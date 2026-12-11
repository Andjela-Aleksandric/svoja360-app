begin;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

insert into public.dashboard_preferences (user_id, layout)
values (auth.uid(), '[{"id":"today","hidden":false}]');

insert into public.saved_client_meals (client_id, name, items)
values (public.current_client_id(), 'Ručak', '[{"name":"Ovsene pahuljice","fiber_g":4.2}]');

insert into public.food_log_entries (client_id, logged_on, meal_slot, name, kcal, fiber_g)
values (public.current_client_id(), '2026-12-11', 'breakfast', 'Ovsene pahuljice', 150, 4.2);

do $$ begin
  assert public.copy_client_food_day('2026-12-11', '2026-12-12', '2026-12-11') = 1, 'copy one entry';
  assert (select planned and fiber_g = 4.2 from public.food_log_entries where logged_on = '2026-12-12'),
    'copied entry stays planned and keeps fiber';
  assert public.copy_client_food_day('2026-12-11', '2026-12-12', '2026-12-11') = -1, 'repeated copy is refused';
end $$;

select set_config('request.jwt.claims', '{"sub":"b1b1b1b1-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
do $$ begin
  assert not exists (select 1 from public.dashboard_preferences), 'cannot read another layout';
  assert not exists (select 1 from public.saved_client_meals), 'cannot read another saved meal';
  assert public.copy_client_food_day('2026-12-11', '2026-12-12', '2026-12-11') = 0, 'cannot copy another client diary';
end $$;

rollback;
