-- =============================================================
-- Try to break it: a practice test for step 1
-- Run after 001_rental_tables.sql. It undoes itself at the end,
-- so nothing here is saved.
-- =============================================================
begin;

create temp table results (test text, result text) on commit drop;

do $$
declare
  test_order uuid;
begin
  insert into public.orders (customer_name, customer_email)
  values ('Test Customer', 'test@example.com')
  returning id into test_order;

  -- Tent 1 goes out June 7 and comes back June 10.
  insert into public.bookings (order_id, unit_id, pickup_date, return_date)
  values (test_order, 'tent-1', '2027-06-07', '2027-06-10');
  insert into results values ('1. Book tent 1, June 7 to 10', 'accepted');

  -- Same tent, picked up on the day it's being returned. Should be blocked.
  begin
    insert into public.bookings (order_id, unit_id, pickup_date, return_date)
    values (test_order, 'tent-1', '2027-06-10', '2027-06-12');
    insert into results values ('2. Same tent, pickup June 10', 'PROBLEM: accepted');
  exception when exclusion_violation then
    insert into results values ('2. Same tent, pickup June 10', 'blocked');
  end;

  -- Same tent the next morning. Should work.
  insert into public.bookings (order_id, unit_id, pickup_date, return_date)
  values (test_order, 'tent-1', '2027-06-11', '2027-06-13');
  insert into results values ('3. Same tent, pickup June 11', 'accepted');

  -- The other tent on the first dates. Should work.
  insert into public.bookings (order_id, unit_id, pickup_date, return_date)
  values (test_order, 'tent-2', '2027-06-07', '2027-06-10');
  insert into results values ('4. Tent 2, June 7 to 10', 'accepted');

  -- Cancel the first booking, then book those dates again. Should work.
  update public.bookings set status = 'cancelled'
  where unit_id = 'tent-1' and pickup_date = '2027-06-07';
  insert into public.bookings (order_id, unit_id, pickup_date, return_date)
  values (test_order, 'tent-1', '2027-06-07', '2027-06-10');
  insert into results values ('5. Cancel tent 1, then rebook it', 'accepted');
end $$;

select * from results order by test;

rollback;
