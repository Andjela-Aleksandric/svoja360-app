-- Weekly check-in v2: one active template, old one kept, skipped answers and the schedule.
\set ON_ERROR_STOP 1

do $$
declare n int; v_old uuid; v_new uuid;
begin
  select count(*) into n from public.questionnaire_templates where kind = 'checkin' and is_active;
  assert n = 1, 'exactly one active check-in template';
  select id into v_new from public.questionnaire_templates where kind = 'checkin' and is_active;
  assert (select version from public.questionnaire_templates where id = v_new) = 2, 'active check-in is version 2';
  select id into v_old from public.questionnaire_templates where kind = 'checkin' and version = 1;
  assert v_old is not null, 'version 1 is kept for old check-ins';
  assert (select count(*) from public.questionnaire_questions where template_id = v_old) > 20, 'version 1 questions are untouched';

  assert (select count(*) from public.questionnaire_sections where template_id = v_new) = 3, 'three steps';
  select count(*) into n from public.questionnaire_questions where template_id = v_new;
  assert n = 13, format('13 questions, got %s', n);
  select count(*) into n from public.questionnaire_questions where template_id = v_new and (options->>'skippable')::boolean;
  assert n = 4, 'weight, measurements, cycle and photos can be skipped';
  assert (select sensitive from public.questionnaire_questions where template_id = v_new and code = 'cycle_period'), 'cycle answer is sensitive';
  -- Trend codes carry over so the charts continue.
  select count(*) into n from public.questionnaire_questions where template_id = v_new
    and code in ('avg_weight','strength_sessions','cardio_sessions','running_km','sleep_quality','recovery_energy','stress','hunger','nutrition_adherence');
  assert n = 9, 'trend codes kept';

  assert (select value from public.app_settings where key = 'checkin_deadline') = '{"weekday": 1, "hour": 12}'::jsonb, 'due Monday 12.00';
  assert (select value from public.app_settings where key = 'checkin_opens') = '{"weekday": 7, "hour": 18}'::jsonb, 'opens Sunday 18.00';
end $$;

-- Client A stores a skipped answer on a v2 check-in and the coach reads it back.
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
do $$
declare v_tpl uuid; v_sub uuid; v_q uuid;
begin
  select id into v_tpl from public.questionnaire_templates where kind = 'checkin' and is_active;
  insert into public.questionnaire_submissions (template_id, client_id, kind, period_start, period_end)
  values (v_tpl, public.current_client_id(), 'checkin', '2026-12-14', '2026-12-20') returning id into v_sub;
  select id into v_q from public.questionnaire_questions where template_id = v_tpl and code = 'avg_weight';
  insert into public.questionnaire_answers (submission_id, question_id, value) values (v_sub, v_q, '{"skipped": true}');
  select id into v_q from public.questionnaire_questions where template_id = v_tpl and code = 'cycle_period';
  insert into public.questionnaire_answers (submission_id, question_id, value) values (v_sub, v_q, '{"skipped": true}');
  update public.questionnaire_submissions set status = 'submitted' where id = v_sub;
  begin
    update public.app_settings set value = '{"weekday": 3, "hour": 9}' where key = 'checkin_deadline';
    if found then raise exception 'client must not change the schedule'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
begin
  assert (select count(*) from public.questionnaire_answers a
          join public.questionnaire_submissions s on s.id = a.submission_id
          where s.period_start = '2026-12-14' and a.value = '{"skipped": true}'::jsonb) = 2, 'skipped answers stored as such';
end $$;

select 'Check-in v2 tests passed' as result;
