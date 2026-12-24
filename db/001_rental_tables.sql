-- =============================================================
-- Ponderosa rentals, step 1: the tables
-- Run once: Supabase > SQL Editor > New query > paste > Run
-- Lines starting with two dashes are notes. The database ignores them.
-- =============================================================

-- "begin" and "commit" wrap everything into one package:
-- if any line fails, nothing is saved, so you can fix it and run it again.
begin;

-- An add-on that lets one rule check "same item" and "overlapping dates" together.
create extension if not exists btree_gist with schema extensions;


-- 1. GEAR TYPES: what you offer. One row per product.
create table public.gear_types (
  id              text primary key,          -- short unique name, like 'rooftop-tent'
  name            text not null,             -- what customers see ("not null" = required)
  first_day_cents integer check (first_day_cents >= 0),  -- 4500 = $45.00; empty = no price yet
  extra_day_cents integer check (extra_day_cents >= 0)   -- 1500 = $15.00
);


-- 2. GEAR UNITS: the actual items you own. Two tents = two rows.
create table public.gear_units (
  id           text primary key,             -- like 'tent-1'
  gear_type_id text not null references public.gear_types (id),  -- must match a real gear type
  label        text not null,                -- your own name for it
  is_active    boolean not null default true -- set to false if it's broken or sold
);


-- 3. ORDERS: who is renting. One row per customer request.
create table public.orders (
  id             uuid primary key default gen_random_uuid(),  -- random ID nobody can guess
  customer_name  text not null,
  customer_email text not null,
  customer_phone text,
  vehicle        text,
  notes          text,
  created_at     timestamptz not null default now()           -- filled in automatically
);


-- 4. BOOKINGS: which item is out on which days.
--    Someone renting a tent and a kitchen kit has 1 order with 2 bookings.
create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  unit_id         text not null references public.gear_units (id),
  pickup_date     date not null,             -- pickup from 8am
  return_date     date not null,             -- back by 6pm
  status          text not null default 'held'
                  check (status in ('held', 'confirmed', 'cancelled')),
  hold_expires_at timestamptz,               -- when an unpaid hold runs out (used in step 3)
  created_at      timestamptz not null default now(),

  -- You can't return something before you pick it up.
  constraint return_after_pickup check (return_date >= pickup_date),

  -- THE IMPORTANT ONE: no double bookings.
  -- Reject a booking if the same unit already has one with overlapping dates.
  -- '[]' counts both the pickup day and the return day as taken, so gear
  -- returned by 6pm on the 10th can go out again at 8am on the 11th.
  -- Cancelled bookings are ignored, which frees up their dates.
  constraint no_double_booking exclude using gist (
    unit_id with =,
    daterange(pickup_date, return_date, '[]') with &&
  ) where (status <> 'cancelled')
);

-- Makes it fast to find all the bookings in one order.
create index bookings_order_id_idx on public.bookings (order_id);


-- 5. SECURITY: lock every table.
--    With row level security on and no rules added, website visitors
--    can't read or change anything. Only your own server code can.
alter table public.gear_types enable row level security;
alter table public.gear_units enable row level security;
alter table public.orders     enable row level security;
alter table public.bookings   enable row level security;

revoke all on public.gear_types, public.gear_units, public.orders, public.bookings
  from anon, authenticated;
grant select, insert, update, delete
  on public.gear_types, public.gear_units, public.orders, public.bookings
  to service_role;


-- 6. STARTING INVENTORY: 2 tents and 2 kitchen kits.
insert into public.gear_types (id, name, first_day_cents, extra_day_cents) values
  ('rooftop-tent', 'Rooftop tent',     null, null),   -- price not decided yet
  ('kitchen-kit',  'Camp kitchen kit', 4500, 1500);

insert into public.gear_units (id, gear_type_id, label) values
  ('tent-1',    'rooftop-tent', 'Rooftop tent #1'),
  ('tent-2',    'rooftop-tent', 'Rooftop tent #2'),
  ('kitchen-1', 'kitchen-kit',  'Kitchen kit #1'),
  ('kitchen-2', 'kitchen-kit',  'Kitchen kit #2');

commit;
