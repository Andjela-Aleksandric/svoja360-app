alter table public.food_log_entries add column planned boolean not null default false;

create table public.saved_client_meals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  created_at timestamptz not null default now()
);
create index saved_client_meals_owner_idx on public.saved_client_meals (client_id, created_at);

alter table public.saved_client_meals enable row level security;
grant select, insert, delete on public.saved_client_meals to authenticated;
create policy saved_client_meals_own on public.saved_client_meals
  for all to authenticated
  using (client_id = (select public.current_client_id()))
  with check (client_id = (select public.current_client_id()));

create or replace function public.copy_client_food_day(source_day date, target_day date, today date)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := public.current_client_id();
  copied integer;
begin
  if owner_id is null or source_day = target_day then
    raise exception 'Invalid source or destination' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || target_day::text, 0));
  if exists (select 1 from public.food_log_entries where client_id = owner_id and logged_on = target_day) then
    return -1;
  end if;
  insert into public.food_log_entries
    (client_id, logged_on, meal_slot, food_id, name, quantity_g, kcal, protein_g, carbs_g, fat_g, fiber_g, planned)
  select owner_id, target_day, meal_slot, food_id, name, quantity_g, kcal, protein_g, carbs_g, fat_g, fiber_g,
         target_day >= today
  from public.food_log_entries where client_id = owner_id and logged_on = source_day;
  get diagnostics copied = row_count;
  return copied;
end;
$$;
revoke all on function public.copy_client_food_day(date, date, date) from public, anon;
grant execute on function public.copy_client_food_day(date, date, date) to authenticated;
