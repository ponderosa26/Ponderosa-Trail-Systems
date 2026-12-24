-- Remove the pretend order. Its bookings are deleted along with it.
delete from public.orders
where customer_name = 'TEST - delete me' and customer_email = 'test@example.com';
