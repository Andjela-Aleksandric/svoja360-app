create table public.dashboard_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  layout jsonb not null check (jsonb_typeof(layout) = 'array' and jsonb_array_length(layout) <= 24)
);

alter table public.dashboard_preferences enable row level security;
grant select, insert, update on public.dashboard_preferences to authenticated;
create policy dashboard_preferences_own on public.dashboard_preferences
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
