-- Every request from today on, newest first.
select
  upper(left(o.id::text, 8)) as reference,
  case when b.status = 'held' and b.hold_expires_at <= now() then 'expired' else b.status end as status,
  b.unit_id as item,
  b.pickup_date, b.return_date,
  o.customer_name, o.customer_email, o.customer_phone, o.vehicle, o.crossbars, o.trip_type, o.arrival, o.staying, o.notes,
  to_char(b.hold_expires_at at time zone 'America/Denver', 'Mon DD, HH12:MI AM') as held_until
from public.orders o
join public.bookings b on b.order_id = o.id
where b.return_date >= current_date
order by o.created_at desc, b.unit_id;
