-- Confirm a request: replace PASTE-REF with its reference, then Run.
-- To cancel instead, change 'confirmed' to 'cancelled'.
-- It lists the bookings it changed. An empty list means the reference didn't match.
update public.bookings
set status = 'confirmed'
where order_id in (
  select id from public.orders
  where upper(left(id::text, 8)) = 'PASTE-REF'
)
and status <> 'cancelled'
returning unit_id, pickup_date, return_date, status;
