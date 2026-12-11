alter table public.food_log_entries add column fiber_g numeric(6,1)
  check (fiber_g between 0 and 5000);

update public.food_log_entries as entry
set fiber_g = round(food.fiber_100g * entry.quantity_g / 100, 1)
from public.foods as food
where food.id = entry.food_id and food.fiber_100g is not null and entry.quantity_g is not null;

alter table public.foods add column external_id text unique;
