begin;

create function public.is_coach_account()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach');
$$;

revoke all on function public.is_coach_account() from public, anon, authenticated;
grant execute on function public.is_coach_account() to authenticated, service_role;

create or replace function public.is_coach()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_coach_account()
    and coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal' = 'aal2', false);
$$;

-- Existing coach policies share the same AAL2 check. Restrictive policies also guard
-- paths that clients can use without MFA, including catalogue and settings reads.
do $$
declare
  table_name text;
begin
  for table_name in
    select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relrowsecurity
      and c.relname not in ('profiles', 'client_consents')
  loop
    execute format('create policy coach_requires_mfa on public.%I as restrictive for all to authenticated
      using (not public.is_coach_account() or public.is_coach())
      with check (not public.is_coach_account() or public.is_coach())', table_name);
  end loop;
end $$;

-- The coach needs their own profile to enter the MFA enrolment and verification screen.
create policy coach_mfa_profile on public.profiles as restrictive for select to authenticated
  using (id = auth.uid() or not public.is_coach_account() or public.is_coach());

create policy coach_requires_mfa on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'client-files' or not public.is_coach_account() or public.is_coach())
  with check (bucket_id <> 'client-files' or not public.is_coach_account() or public.is_coach());

create table public.client_terms_acceptances (
  client_id uuid not null references public.clients(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (client_id, version)
);

alter table public.client_terms_acceptances enable row level security;
revoke all on public.client_terms_acceptances from public, anon, authenticated;
grant select on public.client_terms_acceptances to authenticated;
grant select on public.client_terms_acceptances to service_role;

create policy accepted_terms_read on public.client_terms_acceptances for select to authenticated
  using (public.is_coach() or exists (
    select 1 from public.clients c where c.id = client_id and c.user_id = auth.uid()
      and not public.is_coach_account()
  ));

create function public.accept_client_terms(p_version text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  subject_id uuid;
begin
  if p_version is distinct from 'v1' or public.is_coach_account() then
    raise insufficient_privilege using message = 'Invalid terms acceptance';
  end if;

  select c.id into subject_id from public.clients c
  where c.user_id = auth.uid() and c.status <> 'archived';

  if subject_id is null then
    raise insufficient_privilege using message = 'Client account required';
  end if;

  insert into public.client_terms_acceptances (client_id, version)
  values (subject_id, p_version)
  on conflict (client_id, version) do nothing;
end;
$$;

revoke all on function public.accept_client_terms(text) from public, anon, authenticated;
grant execute on function public.accept_client_terms(text) to authenticated;

create or replace function public.current_client_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.clients c
  join public.client_terms_acceptances a on a.client_id = c.id and a.version = 'v1'
  where c.user_id = auth.uid() and c.status <> 'archived' and not public.is_coach_account();
$$;

create or replace function public.client_can_write_answer(p_submission uuid, p_question uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.questionnaire_submissions s
    join public.questionnaire_questions q on q.id = p_question and q.template_id = s.template_id
    where s.id = p_submission and s.client_id = public.current_client_id()
      and s.status <> 'reviewed'
  );
$$;

drop policy client_own_insert on public.client_files;
create policy client_own_insert on public.client_files for insert to authenticated
  with check (client_id = public.current_client_id() and uploaded_by = auth.uid()
    and (storage.foldername(storage_path))[1] = client_id::text
    and (storage.foldername(storage_path))[2] = kind);

-- Retain old rows for administrative review. The application no longer reads or writes them.
revoke all on public.client_consents from public, anon, authenticated;
revoke all on function public.has_consent(uuid, text), public.file_kind_consent(uuid, text)
  from public, anon, authenticated;

create or replace function public.coach_contacts()
returns table (full_name text, phone text) language sql stable security definer set search_path = '' as $$
  select p.full_name, p.phone from public.profiles p
  where p.role = 'coach' and (public.is_coach() or public.current_client_id() is not null)
  order by p.full_name;
$$;

insert into public.app_settings (key, value)
values ('health_signals', '{"high_stress": 8}'::jsonb)
on conflict (key) do nothing;

alter table public.app_settings add constraint app_settings_high_stress_range
  check (key <> 'health_signals' or case
    when jsonb_typeof(value -> 'high_stress') = 'number' then
      (value ->> 'high_stress')::numeric between 1 and 10
      and trunc((value ->> 'high_stress')::numeric) = (value ->> 'high_stress')::numeric
    else false
  end);

create function public.training_health_signals(p_period_start date)
returns table (submission_id uuid, client_id uuid, reason text)
language sql stable security definer set search_path = '' as $$
  select distinct s.id, s.client_id,
    case q.code when 'strength_pain' then 'pain' else 'highStress' end
  from public.questionnaire_submissions s
  join public.clients c on c.id = s.client_id
  join public.questionnaire_answers a on a.submission_id = s.id
  join public.questionnaire_questions q on q.id = a.question_id
  where public.is_coach()
    and s.kind = 'checkin' and s.status in ('submitted', 'reviewed')
    and c.status <> 'archived' and s.period_start = p_period_start
    and case q.code
      when 'strength_pain' then a.value = 'true'::jsonb
      when 'stress' then case when jsonb_typeof(a.value) = 'number'
        then (a.value #>> '{}')::numeric >= (
          select (settings.value ->> 'high_stress')::numeric
          from public.app_settings settings where settings.key = 'health_signals'
        )
        else false end
      else false
    end;
$$;

create function public.read_health_answers(p_submission_id uuid)
returns table (answer_id uuid, question_id uuid, value jsonb)
language sql volatile security definer set search_path = '' as $$
  with answers as materialized (
    select a.id, a.question_id, a.value
    from public.questionnaire_answers a
    join public.questionnaire_questions q on q.id = a.question_id
    where public.is_coach() and a.submission_id = p_submission_id
      and (q.sensitive or q.code ~ '^(cycle|menstruation|period_symptoms|pms)(_|$)' or q.code in (
        'strength_pain', 'strength_pain_details', 'supplements', 'sleep_energy_stress',
        'digestion', 'stress_sources', 'sleep_hours', 'sleep_quality', 'woke_rested',
        'recovery_energy', 'stress', 'mood_motivation'
      ))
  ), logged as (
    insert into public.audit_log (table_name, record_id, action, actor_id)
    select 'questionnaire_answers', id, 'READ_HEALTH', auth.uid() from answers
    returning record_id
  )
  select a.id, a.question_id, a.value from answers a join logged l on l.record_id = a.id;
$$;

revoke all on function public.training_health_signals(date), public.read_health_answers(uuid)
  from public, anon, authenticated;
grant execute on function public.training_health_signals(date), public.read_health_answers(uuid) to authenticated;

update public.questionnaire_submissions
set current_step = current_step - 1
where kind = 'initial' and status = 'draft' and current_step > 0;

commit;
