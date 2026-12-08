-- Remove coach MFA enforcement and drop the stress question and signal from weekly check-ins.
-- Stress questions in the initial intake questionnaire remain untouched.

begin;

create or replace function public.is_coach()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_coach_account();
$$;

do $$
declare
  table_name text;
begin
  for table_name in
    select p.tablename from pg_catalog.pg_policies p
    where p.schemaname = 'public' and p.policyname = 'coach_requires_mfa'
  loop
    execute format('drop policy if exists coach_requires_mfa on public.%I', table_name);
  end loop;
end $$;

drop policy if exists coach_mfa_profile on public.profiles;
drop policy if exists coach_requires_mfa on storage.objects;

alter table public.app_settings drop constraint if exists app_settings_high_stress_range;
delete from public.app_settings where key = 'health_signals';

create or replace function public.training_health_signals(p_period_start date)
returns table (submission_id uuid, client_id uuid, reason text)
language sql stable security definer set search_path = '' as $$
  select distinct s.id, s.client_id, 'pain'::text
  from public.questionnaire_submissions s
  join public.clients c on c.id = s.client_id
  join public.questionnaire_answers a on a.submission_id = s.id
  join public.questionnaire_questions q on q.id = a.question_id
  where public.is_coach()
    and s.kind = 'checkin' and s.status in ('submitted', 'reviewed')
    and c.status <> 'archived' and s.period_start = p_period_start
    and q.code = 'strength_pain'
    and a.value = 'true'::jsonb;
$$;

delete from public.questionnaire_questions q
using public.questionnaire_templates t
where q.template_id = t.id
  and t.kind = 'checkin'
  and t.version = 2
  and q.code = 'stress';

update public.questionnaire_questions q
set position = q.position - 1
from public.questionnaire_templates t, public.questionnaire_sections s
where q.template_id = t.id
  and q.section_id = s.id
  and t.kind = 'checkin'
  and t.version = 2
  and s.position = 3
  and q.position > 3;

commit;
