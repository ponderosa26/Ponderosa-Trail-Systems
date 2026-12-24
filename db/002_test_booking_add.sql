-- Add a pretend order that takes BOTH tents, January 8 to 10, 2027.
-- Run in Supabase > SQL Editor. Remove it later with 002_test_booking_remove.sql.
with new_order as (
  insert into public.orders (customer_name, customer_email)
  values ('TEST - delete me', 'test@example.com')
  returning id
)
insert into public.bookings (order_id, unit_id, pickup_date, return_date, status)
select new_order.id, gear_units.id, '2027-01-08', '2027-01-10', 'confirmed'
from new_order, public.gear_units
where gear_units.gear_type_id = 'rooftop-tent';
