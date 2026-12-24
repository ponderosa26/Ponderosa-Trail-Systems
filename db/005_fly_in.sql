-- =============================================================
-- Ponderosa rentals: local pickup or flying in
-- Adds the trip type and arrival details to each order, and
-- teaches the request_booking function to save them.
-- =============================================================
begin;

alter table public.orders
  add column if not exists trip_type text check (trip_type in ('Local pickup', 'Flying in')),
  add column if not exists arrival text,
  add column if not exists staying text;

-- A function's list of inputs can't be edited, so replace the old one.
drop function if exists public.request_booking(text[], date, date, text, text, text, text, text, text);

create function public.request_booking(
  p_gear_types text[],        -- like {rooftop-tent} or {rooftop-tent,kitchen-kit}
  p_pickup     date,
  p_return     date,
  p_name       text,
  p_email      text,
  p_phone      text default null,
  p_vehicle    text default null,
  p_notes      text default null,
  p_crossbars  text default null,       -- 'Yes', 'No' or 'Not sure'
  p_trip_type  text default null,       -- 'Local pickup' or 'Flying in'
  p_arrival    text default null,       -- when they land
  p_staying    text default null        -- where they're staying
) returns jsonb               -- the answer it sends back
language plpgsql
set search_path = ''          -- security habit: always use full table names
as $$
declare
  v_today   date        := (now() at time zone 'America/Denver')::date;  -- today in Utah
  v_expires timestamptz := now() + interval '24 hours';                  -- how long a hold lasts
  v_units   text[]      := '{}';
  v_type    text;
  v_unit    text;
  v_order   uuid;
begin
  -- 1. Check the request makes sense.
  if coalesce(cardinality(p_gear_types), 0) = 0
     or p_pickup is null or p_return is null
     or p_pickup < v_today
     or p_return <= p_pickup
     or p_return - p_pickup > 30          -- 30 nights at most
     or p_pickup > v_today + 365          -- up to a year ahead
     or coalesce(trim(p_name), '') = '' or coalesce(trim(p_email), '') = ''
  then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;

  -- 2. Take a number: only one request goes through at a time.
  perform pg_advisory_xact_lock(hashtext('ponderosa-booking'));

  -- 3. Release holds that ran out.
  update public.bookings set status = 'cancelled'
  where status = 'held' and hold_expires_at <= now();

  -- 4. One person can't tie up everything: 2 open requests per email.
  if (select count(distinct o.id)
      from public.orders o join public.bookings b on b.order_id = o.id
      where lower(o.customer_email) = lower(trim(p_email)) and b.status = 'held') >= 2
  then
    return jsonb_build_object('ok', false, 'reason', 'too_many');
  end if;

  -- 5. For each kind of gear, find one item that's free for the whole trip.
  for v_type in select distinct unnest(p_gear_types) loop
    v_unit := null;
    select u.id into v_unit
    from public.gear_units u
    where u.gear_type_id = v_type
      and u.is_active
      and not exists (
        select 1 from public.bookings b
        where b.unit_id = u.id
          and b.status <> 'cancelled'
          and b.pickup_date <= p_return
          and b.return_date >= p_pickup
      )
    order by u.id
    limit 1;

    if v_unit is null then
      return jsonb_build_object('ok', false, 'reason', 'taken');
    end if;
    v_units := v_units || v_unit;
  end loop;

  -- 6. Save the order, then hold each item.
  insert into public.orders (customer_name, customer_email, customer_phone, vehicle, crossbars, trip_type, arrival, staying, notes)
  values (trim(p_name), trim(p_email), nullif(trim(p_phone), ''), nullif(trim(p_vehicle), ''), nullif(trim(p_crossbars), ''),
    nullif(trim(p_trip_type), ''), nullif(trim(p_arrival), ''), nullif(trim(p_staying), ''), nullif(trim(p_notes), ''))
  returning id into v_order;

  insert into public.bookings (order_id, unit_id, pickup_date, return_date, status, hold_expires_at)
  select v_order, unit_id, p_pickup, p_return, 'held', v_expires
  from unnest(v_units) as unit_id;

  -- 7. Tell the website it worked. The reference is the start of the order's ID.
  return jsonb_build_object(
    'ok', true,
    'reference', upper(left(v_order::text, 8)),
    'hold_expires_at', v_expires
  );
end;
$$;

-- Only your server may use it. Visitors can't call it directly.
revoke execute on function public.request_booking(text[], date, date, text, text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.request_booking(text[], date, date, text, text, text, text, text, text, text, text, text)
  to service_role;

commit;
