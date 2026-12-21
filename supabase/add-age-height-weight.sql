alter table public.profiles add column if not exists age smallint check (age between 16 and 100);
alter table public.profiles add column if not exists height_cm smallint check (height_cm between 100 and 250);
alter table public.profiles add column if not exists weight_kg smallint check (weight_kg between 30 and 300);
grant update (age, height_cm, weight_kg) on public.profiles to authenticated;
