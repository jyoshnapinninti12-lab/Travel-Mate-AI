-- TravelMate AI — Production Database Schema & Row Level Security
-- Migration: 001_initial_schema.sql

create extension if not exists "pgcrypto";

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  travelers int not null default 1 check (travelers between 1 and 50),
  currency text not null default 'INR' check (currency in ('INR', 'USD')),
  budget_amount numeric(12,2) not null check (budget_amount > 0),
  travel_style text not null check (travel_style in ('budget', 'solo', 'college_trip', 'family', 'adventure')),
  interests text[] not null default '{}',
  ai_source text not null default 'mock' check (ai_source in ('gemini', 'mock')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_dates check (end_date >= start_date)
);

create table if not exists public.itinerary_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_number int not null check (day_number >= 1),
  day_date date not null,
  theme text not null,
  morning jsonb not null,
  afternoon jsonb not null,
  evening jsonb not null,
  estimated_daily_cost numeric(12,2) not null default 0 check (estimated_daily_cost >= 0),
  created_at timestamptz not null default now(),
  unique (trip_id, day_number)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null check (category in ('transport', 'stay', 'food', 'activities', 'misc')),
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.packing_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('Documents', 'Clothes', 'Electronics', 'Health')),
  label text not null,
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_trips_user_id on public.trips(user_id);
create index if not exists idx_itinerary_days_trip_id on public.itinerary_days(trip_id);
create index if not exists idx_expenses_trip_id on public.expenses(trip_id);
create index if not exists idx_packing_items_trip_id on public.packing_items(trip_id);

-- Automatic updated_at maintenance on public.trips
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_trips_set_updated_at on public.trips;
create trigger trg_trips_set_updated_at
  before update on public.trips
  for each row
  execute function public.set_updated_at();

-- ============================================================
-- Row Level Security (RLS) — Strict Per-User Isolation
-- ============================================================

alter table public.trips enable row level security;
alter table public.itinerary_days enable row level security;
alter table public.expenses enable row level security;
alter table public.packing_items enable row level security;

-- trips policies
drop policy if exists "trips_select_own" on public.trips;
create policy "trips_select_own" on public.trips
  for select using (auth.uid() = user_id);

drop policy if exists "trips_insert_own" on public.trips;
create policy "trips_insert_own" on public.trips
  for insert with check (auth.uid() = user_id);

drop policy if exists "trips_update_own" on public.trips;
create policy "trips_update_own" on public.trips
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "trips_delete_own" on public.trips;
create policy "trips_delete_own" on public.trips
  for delete using (auth.uid() = user_id);

-- itinerary_days policies
drop policy if exists "itinerary_days_select_own" on public.itinerary_days;
create policy "itinerary_days_select_own" on public.itinerary_days
  for select using (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "itinerary_days_insert_own" on public.itinerary_days;
create policy "itinerary_days_insert_own" on public.itinerary_days
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "itinerary_days_update_own" on public.itinerary_days;
create policy "itinerary_days_update_own" on public.itinerary_days
  for update using (auth.uid() = user_id) with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "itinerary_days_delete_own" on public.itinerary_days;
create policy "itinerary_days_delete_own" on public.itinerary_days
  for delete using (auth.uid() = user_id);

-- expenses policies
drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own" on public.expenses
  for select using (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own" on public.expenses
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own" on public.expenses
  for update using (auth.uid() = user_id) with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own" on public.expenses
  for delete using (auth.uid() = user_id);

-- packing_items policies
drop policy if exists "packing_items_select_own" on public.packing_items;
create policy "packing_items_select_own" on public.packing_items
  for select using (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "packing_items_insert_own" on public.packing_items;
create policy "packing_items_insert_own" on public.packing_items
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "packing_items_update_own" on public.packing_items;
create policy "packing_items_update_own" on public.packing_items
  for update using (auth.uid() = user_id) with check (
    auth.uid() = user_id
    and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid())
  );

drop policy if exists "packing_items_delete_own" on public.packing_items;
create policy "packing_items_delete_own" on public.packing_items
  for delete using (auth.uid() = user_id);
