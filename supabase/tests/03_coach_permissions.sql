-- Access checks for 20261207000009_coach_permissions.sql.
-- Runs after 01_rls.sql and 02_functions.sql have created clients A and B and both coaches.
\set ON_ERROR_STOP 1

-- 01_rls.sql accepts the terms for both clients. Client A starts over to cover the first sign-in.
delete from public.client_terms_acceptances where client_id = 'aaaaaaaa-0000-0000-0000-00000000000a';

-- ---------------------------------------------------------------------------
-- Fixtures (as table owner)
-- ---------------------------------------------------------------------------
insert into public.nutrition_plans (id, client_id, name, status, kcal_target) values
  ('ce000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'Ishrana A', 'active', 2000),
  ('ce000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-00000000000b', 'Ishrana B', 'active', 2100);

insert into public.body_measurements (id, client_id, measured_on, weight_kg) values
  ('cb000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', '2026-11-30', 64),
  ('cb000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-00000000000b', '2026-11-30', 70);

insert into public.questionnaire_submissions (id, template_id, client_id, kind, status, period_start, period_end)
select v.id::uuid, t.id, v.client_id::uuid, 'checkin', 'submitted', '2026-11-30', '2026-12-06'
from public.questionnaire_templates t,
  (values ('c5000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a'),
          ('c5000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b')) v(id, client_id)
where t.kind = 'checkin' and t.version = 1;

insert into public.questionnaire_answers (id, submission_id, question_id, value)
select v.id::uuid, v.submission_id::uuid, q.id, v.value::jsonb
from (values
  ('ca000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-00000000000a', 'stress', '9'),
  ('ca000000-0000-0000-0000-00000000000b', 'c5000000-0000-0000-0000-00000000000b', 'stress', '5'),
  ('ca000000-0000-0000-0000-0000000000b2', 'c5000000-0000-0000-0000-00000000000b', 'strength_pain', 'true')
) v(id, submission_id, code, value)
join public.questionnaire_questions q on q.code = v.code
join public.questionnaire_templates t on t.id = q.template_id and t.kind = 'checkin' and t.version = 1;

insert into public.client_files (id, client_id, kind, storage_path, file_name, mime_type, size_bytes, photo_angle, uploaded_by) values
  ('cf000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 'progress_photo',
   'aaaaaaaa-0000-0000-0000-00000000000a/progress_photo/front.jpg', 'front.jpg', 'image/jpeg', 1000, 'front',
   'a1a1a1a1-0000-0000-0000-0000000000a1');
insert into storage.objects (bucket_id, name, owner) values
  ('client-files', 'aaaaaaaa-0000-0000-0000-00000000000a/progress_photo/front.jpg', 'a1a1a1a1-0000-0000-0000-0000000000a1');

-- Counts every client-data table so a coach without MFA can be checked against all of them.
create function pg_temp.visible_rows()
returns table (table_name text, n bigint) language plpgsql as $$
declare t text;
begin
  for t in
    select c.relname from pg_catalog.pg_class c
    join pg_catalog.pg_namespace ns on ns.oid = c.relnamespace
    where ns.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
    order by c.relname
  loop
    begin
      execute format('select count(*) from public.%I', t) into n;
    exception when insufficient_privilege then
      n := -1;
    end;
    table_name := t;
    return next;
  end loop;
  table_name := 'storage.objects';
  select count(*) into n from storage.objects;
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Client A before accepting the terms sees no client data
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', false);
do $$
declare n int;
begin
  assert public.current_client_id() is null, 'no client access before terms';
  select count(*) into n from public.workout_sessions;           assert n = 0, 'no workouts before terms';
  select count(*) into n from public.questionnaire_submissions;  assert n = 0, 'no submissions before terms';
  select count(*) into n from public.client_files;               assert n = 0, 'no files before terms';
  begin
    perform public.accept_client_terms('v2');
    raise exception 'unknown terms version must be rejected';
  exception when insufficient_privilege then null;
  end;
  perform public.accept_client_terms('v1');
  perform public.accept_client_terms('v1');
  assert public.current_client_id() = 'aaaaaaaa-0000-0000-0000-00000000000a', 'client access after terms';
  select count(*) into n from public.client_terms_acceptances;   assert n = 1, 'acceptance stored once';
end $$;
reset role;

-- Client B accepts too, so isolation is checked between two active clients.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"b1b1b1b1-0000-0000-0000-0000000000b1","role":"authenticated","aal":"aal1"}', false);
select public.accept_client_terms('v1');
reset role;

-- A coach account cannot accept client terms.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', false);
do $$ begin
  perform public.accept_client_terms('v1');
  raise exception 'coach must not accept client terms';
exception when insufficient_privilege then null;
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- 2. Client A cannot read or change client B's data
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', false);
do $$
declare n int; b uuid := 'bbbbbbbb-0000-0000-0000-00000000000b';
begin
  select count(*) into n from public.clients where id = b;                    assert n = 0, 'A cannot see B client row';
  select count(*) into n from public.questionnaire_submissions where client_id = b; assert n = 0, 'A cannot see B check-ins';
  select count(*) into n from public.questionnaire_answers
    where submission_id = 'c5000000-0000-0000-0000-00000000000b';             assert n = 0, 'A cannot see B answers';
  select count(*) into n from public.body_measurements where client_id = b;   assert n = 0, 'A cannot see B measurements';
  select count(*) into n from public.nutrition_plans where client_id = b;     assert n = 0, 'A cannot see B nutrition plan';
  select count(*) into n from public.training_programs where client_id = b;   assert n = 0, 'A cannot see B training program';
  select count(*) into n from public.workout_sessions where client_id = b;    assert n = 0, 'A cannot see B workouts';
  select count(*) into n from public.client_terms_acceptances where client_id = b; assert n = 0, 'A cannot see B terms';
  select count(*) into n from storage.objects where name like b::text || '/%'; assert n = 0, 'A cannot see B storage objects';

  select count(*) into n from public.body_measurements where id = 'cb000000-0000-0000-0000-000000000001';
  assert n = 1, 'A sees own measurement';
  select count(*) into n from public.client_files where id = 'cf000000-0000-0000-0000-00000000000a';
  assert n = 1, 'A sees own photo';

  update public.body_measurements set weight_kg = 99 where client_id = b;
  get diagnostics n = row_count;                                               assert n = 0, 'A cannot update B measurement';
  update public.questionnaire_answers set value = '1'::jsonb where submission_id = 'c5000000-0000-0000-0000-00000000000b';
  get diagnostics n = row_count;                                               assert n = 0, 'A cannot update B answers';
  delete from public.questionnaire_answers where submission_id = 'c5000000-0000-0000-0000-00000000000b';
  get diagnostics n = row_count;                                               assert n = 0, 'A cannot delete B answers';

  begin
    insert into public.body_measurements (client_id, measured_on, weight_kg) values (b, '2026-12-01', 50);
    raise exception 'A must not insert a measurement for B';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.questionnaire_answers (submission_id, question_id, value)
    select 'c5000000-0000-0000-0000-00000000000b', q.id, '3'::jsonb
    from public.questionnaire_questions q join public.questionnaire_templates t on t.id = q.template_id
    where t.kind = 'checkin' and q.code = 'energy' limit 1;
    if found then raise exception 'A must not answer on B check-in'; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.client_files (client_id, kind, storage_path, file_name, mime_type, size_bytes)
    values (b, 'progress_photo', b::text || '/progress_photo/x.jpg', 'x.jpg', 'image/jpeg', 10);
    raise exception 'A must not register a file for B';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.read_health_answers('c5000000-0000-0000-0000-00000000000b');
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.read_health_answers('c5000000-0000-0000-0000-00000000000b');
  assert n = 0, 'client gets no health answers through the coach function';
  select count(*) into n from public.training_health_signals('2026-11-30');   assert n = 0, 'client gets no signals';
end $$;

-- Without the old consent flow, a client can save a health answer and a photo on their own record.
do $$
declare sub uuid; q uuid;
begin
  insert into public.questionnaire_submissions (template_id, client_id, kind, status, period_start, period_end)
  select id, 'aaaaaaaa-0000-0000-0000-00000000000a', 'checkin', 'draft', '2026-12-07', '2026-12-13'
  from public.questionnaire_templates where kind = 'checkin' and is_active
  returning id into sub;
  select qq.id into q from public.questionnaire_questions qq
    join public.questionnaire_templates t on t.id = qq.template_id and t.kind = 'checkin' and t.is_active
    where qq.code = 'stress';
  insert into public.questionnaire_answers (submission_id, question_id, value) values (sub, q, '6'::jsonb);
  insert into public.client_files (client_id, kind, storage_path, file_name, mime_type, size_bytes, photo_angle)
  values ('aaaaaaaa-0000-0000-0000-00000000000a', 'progress_photo',
          'aaaaaaaa-0000-0000-0000-00000000000a/progress_photo/side.jpg', 'side.jpg', 'image/jpeg', 10, 'side');
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- 3. Coach without an MFA session sees nothing and changes nothing
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
\echo 'coach 1 without MFA, visible rows per table (-1 means no table privilege)'
select table_name, n from pg_temp.visible_rows() order by table_name;
do $$
declare r record; n int;
begin
  assert not public.is_coach(), 'aal1 coach is not a coach';
  for r in select * from pg_temp.visible_rows() loop
    if r.table_name = 'profiles' then
      assert r.n = 1, 'aal1 coach sees only own profile';
    else
      assert r.n <= 0, format('aal1 coach must see no rows in %s, saw %s', r.table_name, r.n);
    end if;
  end loop;

  update public.training_programs set name = 'x';            get diagnostics n = row_count; assert n = 0, 'aal1 coach cannot edit training';
  update public.nutrition_plans set kcal_target = 1500;      get diagnostics n = row_count; assert n = 0, 'aal1 coach cannot edit nutrition';
  update public.questionnaire_answers set value = '1'::jsonb; get diagnostics n = row_count; assert n = 0, 'aal1 coach cannot edit health answers';
  update public.app_settings set value = value;              get diagnostics n = row_count; assert n = 0, 'aal1 coach cannot edit settings';
  select count(*) into n from public.read_health_answers('c5000000-0000-0000-0000-00000000000a'); assert n = 0, 'aal1 coach gets no health answers';
  select count(*) into n from public.training_health_signals('2026-11-30'); assert n = 0, 'aal1 coach gets no signals';
  select count(*) into n from public.coach_contacts(); assert n = 0, 'aal1 coach gets no contacts';
  begin
    insert into public.coach_notes (client_id, body) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'x');
    raise exception 'aal1 coach must not insert notes';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- A JWT without an aal claim is treated the same as aal1.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', false);
do $$
declare r record;
begin
  assert not public.is_coach(), 'coach without aal claim is not a coach';
  for r in select * from pg_temp.visible_rows() loop
    if r.table_name <> 'profiles' then
      assert r.n <= 0, format('coach without aal claim must see no rows in %s, saw %s', r.table_name, r.n);
    end if;
  end loop;
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- 4. Both coaches with MFA see and edit training, nutrition and health data
-- ---------------------------------------------------------------------------
create function pg_temp.check_mfa_coach(suffix text)
returns void language plpgsql as $$
declare n int; audit_before int;
begin
  assert public.is_coach(), 'coach with aal2';
  select count(*) into n from public.clients
    where id in ('aaaaaaaa-0000-0000-0000-00000000000a', 'bbbbbbbb-0000-0000-0000-00000000000b');
  assert n = 2, 'coach sees both clients';
  select count(*) into n from public.questionnaire_answers
    where submission_id in ('c5000000-0000-0000-0000-00000000000a', 'c5000000-0000-0000-0000-00000000000b');
  assert n = 3, 'coach sees health answers of both clients';
  select count(*) into n from public.client_files
    where storage_path in ('aaaaaaaa-0000-0000-0000-00000000000a/progress_photo/front.jpg',
                           'aaaaaaaa-0000-0000-0000-00000000000a/progress_photo/side.jpg');
  assert n = 2, 'coach sees both photos of client A';
  select count(*) into n from storage.objects where bucket_id = 'client-files'; assert n >= 2, 'coach sees stored files';
  select count(*) into n from public.client_terms_acceptances;  assert n = 2, 'coach sees terms acceptances';

  update public.training_programs set name = 'Program A ' || suffix
    where id = 'a0000000-0000-0000-0000-00000000000a';
  get diagnostics n = row_count; assert n = 1, 'coach edits training';
  update public.nutrition_plans set kcal_target = kcal_target + 10
    where id in ('ce000000-0000-0000-0000-000000000001', 'ce000000-0000-0000-0000-000000000002');
  get diagnostics n = row_count; assert n = 2, 'coach edits nutrition';
  update public.questionnaire_answers set value = value where id = 'ca000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count; assert n = 1, 'coach edits health answers';
  update public.body_measurements set weight_kg = weight_kg where client_id = 'bbbbbbbb-0000-0000-0000-00000000000b';
  get diagnostics n = row_count; assert n = 1, 'coach edits measurements';
  insert into public.coach_notes (client_id, body) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'Beleška posle check-ina');

  select count(*) into audit_before from public.audit_log where action = 'READ_HEALTH';
  select count(*) into n from public.read_health_answers('c5000000-0000-0000-0000-00000000000b');
  assert n = 2, 'coach reads health answers';
  assert (select count(*) from public.audit_log where action = 'READ_HEALTH') = audit_before + 2, 'health read is logged';

  select count(*) into n from public.coach_contacts(); assert n = 2, 'coach sees both coach contacts';
end $$;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', false);
select pg_temp.check_mfa_coach('1');
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', false);
select pg_temp.check_mfa_coach('2');
reset role;

do $$ begin
  assert (select name from public.training_programs where id = 'a0000000-0000-0000-0000-00000000000a') = 'Program A 2',
    'second coach edit persisted';
  assert (select kcal_target from public.nutrition_plans where id = 'ce000000-0000-0000-0000-000000000001') = 2020,
    'both coaches edited nutrition';
end $$;

-- ---------------------------------------------------------------------------
-- 5. High-stress threshold comes from settings and coaches can change it
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal2"}', false);
do $$
declare n int;
begin
  assert (select (value ->> 'high_stress')::int from public.app_settings where key = 'health_signals') = 8, 'default threshold is 8';
  select count(*) into n from public.training_health_signals('2026-11-30')
    where client_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and reason = 'highStress';
  assert n = 1, 'stress 9 is a signal at threshold 8';
  select count(*) into n from public.training_health_signals('2026-11-30')
    where client_id = 'bbbbbbbb-0000-0000-0000-00000000000b' and reason = 'pain';
  assert n = 1, 'reported pain is a signal';
  select count(*) into n from public.training_health_signals('2026-11-30')
    where client_id = 'bbbbbbbb-0000-0000-0000-00000000000b' and reason = 'highStress';
  assert n = 0, 'stress 5 is not a signal';

  update public.app_settings set value = '{"high_stress": 10}' where key = 'health_signals';
  select count(*) into n from public.training_health_signals('2026-11-30') where reason = 'highStress';
  assert n = 0, 'threshold 10 removes the stress signal';

  update public.app_settings set value = '{"high_stress": 5}' where key = 'health_signals';
  select count(*) into n from public.training_health_signals('2026-11-30') where reason = 'highStress';
  assert n = 2, 'threshold 5 flags both clients';

  begin
    update public.app_settings set value = '{"high_stress": 11}' where key = 'health_signals';
    raise exception 'threshold above 10 must be rejected';
  exception when check_violation then null;
  end;
  begin
    update public.app_settings set value = '{"high_stress": 7.5}' where key = 'health_signals';
    raise exception 'fractional threshold must be rejected';
  exception when check_violation then null;
  end;
  begin
    update public.app_settings set value = '{}' where key = 'health_signals';
    raise exception 'missing threshold must be rejected';
  exception when check_violation then null;
  end;
  update public.app_settings set value = '{"high_stress": 8}' where key = 'health_signals';
end $$;
reset role;

-- A client can read settings but never change the threshold.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', false);
do $$
declare n int;
begin
  update public.app_settings set value = '{"high_stress": 3}' where key = 'health_signals';
  get diagnostics n = row_count; assert n = 0, 'client cannot change threshold';
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- 6. The old consent table and helpers are closed to app roles
-- ---------------------------------------------------------------------------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', false);
do $$ begin
  begin
    perform 1 from public.client_consents;
    raise exception 'client_consents must be closed';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.has_consent('aaaaaaaa-0000-0000-0000-00000000000a', 'health_data');
    raise exception 'has_consent must be closed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select 'Coach permission tests passed' as result;
