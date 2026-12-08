-- Weekly check-in, version 2: three short steps instead of seven sections.
--
-- The old template is switched off but kept, so every check-in sent with it still shows
-- its own questions. Codes that feed the trend charts (avg_weight, strength_sessions,
-- cardio_sessions, running_km, sleep_quality, recovery_energy, stress, hunger,
-- nutrition_adherence) keep their names so the charts continue across both versions.
--
-- Questions with "skippable": true may be answered with {"skipped": true}. For those,
-- "required" means answered or skipped on purpose, so the coach can tell the two apart.
--
-- The check-in now opens on Sunday at 18.00 and is due on Monday at 12.00, Belgrade time.
-- No client data is changed or removed here.

begin;

do $$
declare
  t uuid;
  s1 uuid; s2 uuid; s3 uuid;
  scale jsonb := '{"min":1,"max":10}';
begin
  if exists (select 1 from public.questionnaire_templates where kind = 'checkin' and version = 2) then return; end if;

  update public.questionnaire_templates set is_active = false where kind = 'checkin' and is_active;

  insert into public.questionnaire_templates (kind, name, version, is_active)
    values ('checkin', 'Nedeljni izveštaj', 2, true) returning id into t;

  insert into public.questionnaire_sections (template_id, position, title, description) values
    (t, 1, 'Nedelja u brojevima', 'Popunili smo iz vašeg dnevnika. Proverite i ispravite ako nešto ne štima.') returning id into s1;
  insert into public.questionnaire_sections (template_id, position, title, description) values
    (t, 2, 'Telo', 'Sve ovde možete da preskočite.') returning id into s2;
  insert into public.questionnaire_sections (template_id, position, title, description) values
    (t, 3, 'Kako se osećate', 'Prva ocena koja vam padne na pamet je obično tačna.') returning id into s3;

  insert into public.questionnaire_questions
    (template_id, section_id, position, code, label, type, required, sensitive, options, unit, help_text) values
    (t, s1, 1, 'strength_sessions', 'Treninzi snage', 'planned_done', true, false, null, null, null),
    (t, s1, 2, 'cardio_sessions', 'Trčanje i kardio', 'planned_done', true, false, null, null, null),
    (t, s1, 3, 'running_km', 'Ukupno pretrčano', 'number', false, false, '{"min":0,"max":300,"step":0.1}', 'km', null),
    (t, s1, 4, 'avg_weight', 'Prosečna jutarnja kilaža', 'number', true, false,
       '{"min":35,"max":250,"step":0.1,"skippable":true}', 'kg', 'Iz jutarnjih merenja ove nedelje. Ako se niste merili, preskočite.'),

    (t, s2, 1, 'measurements', 'Obimi', 'measurements', true, false,
       '{"fields":["waist_cm","hips_cm","chest_cm","thigh_cm","arm_cm"],"skippable":true}', 'cm', null),
    (t, s2, 2, 'cycle_period', 'Da li ste imali menstruaciju ove nedelje?', 'single_choice', true, true,
       '{"choices":["Da","Ne","Ne pratim"],"skippable":true}', null, 'Pomaže da razumemo promene u kilaži, snazi i gladi.'),
    (t, s2, 3, 'progress_photos', 'Fotografije napretka', 'file', true, false,
       '{"kind":"progress_photo","multiple":true,"accept":"image/*","angles":["front","side","back"],"skippable":true}', null, null),

    (t, s3, 1, 'recovery_energy', 'Energija i oporavak', 'scale', true, false, scale || '{"minLabel":"Iscrpljena","maxLabel":"Puna energije"}', null, null),
    (t, s3, 2, 'sleep_quality', 'San', 'scale', true, false, scale || '{"minLabel":"Veoma loš","maxLabel":"Odličan"}', null, null),
    (t, s3, 3, 'stress', 'Stres', 'scale', true, false, scale || '{"minLabel":"Bez stresa","maxLabel":"Veoma visok"}', null, null),
    (t, s3, 4, 'hunger', 'Glad', 'scale', true, false, scale || '{"minLabel":"Bez gladi","maxLabel":"Stalno gladna"}', null, null),
    (t, s3, 5, 'nutrition_adherence', 'Pridržavanje plana ishrane', 'scale', true, false, scale || '{"minLabel":"Nimalo","maxLabel":"U potpunosti"}', null, null),
    (t, s3, 6, 'weekly_note', 'Nešto što treba da znamo?', 'long_text', false, false, null, null, null);
end $$;

insert into public.app_settings (key, value) values ('checkin_deadline', '{"weekday": 1, "hour": 12}'::jsonb)
  on conflict (key) do update set value = excluded.value;
insert into public.app_settings (key, value) values ('checkin_opens', '{"weekday": 7, "hour": 18}'::jsonb)
  on conflict (key) do nothing;

commit;
