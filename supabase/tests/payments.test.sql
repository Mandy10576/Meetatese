-- Online payments: holding stock, recording payments once, expiry and late payments. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@pay.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'alice@pay.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@pay.test');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a1', 'admin');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-000000000001', 'Pay Shirt', 'pay-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'PAY-M', 'M', 'Flax', 2625, 5);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'Alice', '9876543210', '1 Road', 'Pune', 'Maharashtra', '411001');
insert into public.coupons (code, discount_type, discount_value) values ('PAYTEN', 'percentage', 10);

-- Helpers: act as Alice, fill her cart, and place an online order
create function pg_temp.as_alice() returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true);
end $$;
create function pg_temp.online_order(p_coupon text default null) returns uuid language plpgsql as $$
declare v uuid;
begin
  perform pg_temp.as_alice();
  insert into public.carts default values on conflict (user_id) do nothing;
  insert into public.cart_items (cart_id, variant_id, quantity)
    select id, '22222222-0000-0000-0000-000000000001', 1 from public.carts on conflict do nothing;
  v := (public.place_order('33333333-0000-0000-0000-000000000001', 'razorpay', p_coupon) ->> 'order_id')::uuid;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;
create temp table o (n int primary key, id uuid);
grant select on o to authenticated;

select throws_ok($$select pg_temp.online_order()$$, '22023', 'Online payment is not available right now', 'online payment starts switched off');
reset role;
update public.store_settings set online_enabled = true;

-- 1. The normal path
insert into o values (1, pg_temp.online_order('PAYTEN'));
select is((select status::text from public.orders where id = (select id from o where n = 1)), 'pending', 'an online order waits for payment');
select is((select status || '/' || amount from public.payments where order_id = (select id from o where n = 1)), 'pending/2461.00', 'the payment is pending for the full total');
select ok((select expires_at between now() + interval '29 minutes' and now() + interval '31 minutes' from public.payments where order_id = (select id from o where n = 1)), 'the customer has 30 minutes');
select is((select status::text from public.inventory_reservations where order_id = (select id from o where n = 1)), 'active', 'stock is on hold');
select is((select reserved_quantity from public.product_variants where sku = 'PAY-M'), 1, '...so nobody else can buy it');

select is(public.razorpay_order_details('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 1)) ->> 'amount_paise', '246100', 'the amount to charge comes from the database, in paise');
select is(public.razorpay_order_details('00000000-0000-0000-0000-0000000000b2', (select id from o where n = 1)), null, 'nobody else can pay for or look up the order');
select is(public.attach_razorpay_order((select id from o where n = 1), 'order_A'), 'order_A', 'the Razorpay order is linked');
select is(public.attach_razorpay_order((select id from o where n = 1), 'order_Z'), 'order_A', 'a second tab reuses the first Razorpay order');

-- Customers and staff cannot fake a payment
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select throws_ok($$select public.record_razorpay_payment('order_A', 'pay_fake', 246100, 'INR')$$, '42501', null, 'a customer cannot record a payment');
select throws_ok($$update public.payments set status = 'paid', paid_at = now()$$, '42501', null, 'a customer cannot edit a payment');
select throws_ok($$select public.record_razorpay_refund('pay_1', 100)$$, '42501', null, 'a customer cannot record a refund');
select throws_ok($$select public.cancel_unpaid_order('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 1))$$, '42501', null, 'unpaid orders are cancelled through the server only');
select throws_ok($$select public.razorpay_order_details('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 1))$$, '42501', null, 'payment details are server-only');
select throws_ok($$select public.begin_webhook_event('x', 'y', '{}')$$, '42501', null, 'webhook messages are server-only');
select throws_ok($$select private.expire_unpaid_orders()$$, '42501', null, 'customers cannot expire orders');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select throws_ok($$update public.orders set status = 'confirmed' where id = (select id from o where n = 1)$$, '23514', 'This order has not been paid yet', 'staff cannot confirm an unpaid online order');
select throws_ok($$select public.mark_cod_collected((select id from o where n = 1))$$, '23514', null, 'an online order cannot be marked as cash collected');
reset role;
set local request.jwt.claims = '';

select lives_ok($$select public.record_razorpay_failure('order_A', 'Card declined')$$, 'a failed attempt is noted');
select is((select status || '/' || failure_reason from public.payments where razorpay_order_id = 'order_A'), 'pending/Card declined', '...and the customer can try again');
select is(public.record_razorpay_payment('order_A', 'pay_1', 100, 'INR'), 'amount_mismatch', 'a smaller amount is not accepted');
select is(public.record_razorpay_payment('order_A', 'pay_1', 246100, 'USD'), 'amount_mismatch', 'another currency is not accepted');
select is(public.record_razorpay_payment('order_NONE', 'pay_1', 246100, 'INR'), 'unknown_order', 'an unknown order is not accepted');
select is(public.record_razorpay_payment('order_A', 'pay_1', 246100, 'INR'), 'paid', 'the right payment is recorded');
select is(public.record_razorpay_payment('order_A', 'pay_1', 246100, 'INR'), 'already_paid', 'the same payment twice changes nothing');
select is(public.record_razorpay_payment('order_A', 'pay_2', 246100, 'INR'), 'refund', 'a second payment for the same order is sent back');
select ok((select status = 'paid' and razorpay_payment_id = 'pay_1' and paid_at is not null and failure_reason is null from public.payments where razorpay_order_id = 'order_A'), 'the payment is marked paid');
select is((select status::text from public.inventory_reservations where order_id = (select id from o where n = 1)), 'confirmed', 'the stock is now held until it ships');
update public.payments set expires_at = now() - interval '1 hour' where razorpay_order_id = 'order_A';
select is(private.expire_unpaid_orders(), 0, 'a paid order never expires');
select is(public.cancel_unpaid_order('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 1)), false, 'a paid order cannot be dropped as unpaid');
select lives_ok($$update public.orders set status = 'confirmed' where id = (select id from o where n = 1)$$, 'a paid order can be confirmed');

-- Refunds made in the Razorpay dashboard
select public.record_razorpay_refund('pay_1', 46150);
select is((select status || '/' || refunded_amount from public.payments where razorpay_payment_id = 'pay_1'), 'partially_refunded/461.50', 'a part refund is recorded');
select public.record_razorpay_refund('pay_1', 246100);
select public.record_razorpay_refund('pay_1', 46150);
select is((select status || '/' || refunded_amount from public.payments where razorpay_payment_id = 'pay_1'), 'refunded/2461.00', 'a full refund is recorded, and an old message cannot undo it');

-- A refunded order can only be cancelled (the first order is confirmed, then fully refunded)
select throws_ok($$update public.orders set status = 'processing' where id = (select id from o where n = 1)$$, '23514', 'This order was refunded. Cancel it to put the stock back.', 'a refunded order cannot be packed');
update public.payments set status = 'partially_refunded', refunded_amount = 100 where razorpay_payment_id = 'pay_1';
select lives_ok($$update public.orders set status = 'processing' where id = (select id from o where n = 1)$$, 'a partly refunded order can be packed');
update public.payments set status = 'refunded', refunded_amount = amount where razorpay_payment_id = 'pay_1';
select throws_ok($$update public.orders set status = 'shipped' where id = (select id from o where n = 1)$$, '23514', 'This order was refunded. Cancel it to put the stock back.', 'a refunded order cannot be shipped');
select is((select reserved_quantity from public.product_variants where sku = 'PAY-M'), 1, '...and its stock is still held');

-- 2. The customer never pays
delete from public.coupon_usage; update public.coupons set used_count = 0;
insert into o values (2, pg_temp.online_order('PAYTEN'));
select public.attach_razorpay_order((select id from o where n = 2), 'order_B');
select is(private.expire_unpaid_orders(), 0, 'an order is left alone while there is time to pay');
update public.payments set expires_at = now() - interval '1 minute' where razorpay_order_id = 'order_B';
select is(private.expire_unpaid_orders(), 1, 'an unpaid order expires');
select is((select o2.status || '/' || p.status from public.orders o2 join public.payments p on p.order_id = o2.id where p.razorpay_order_id = 'order_B'), 'cancelled/cancelled', 'the order and its payment are cancelled');
select is((select reserved_quantity from public.product_variants where sku = 'PAY-M'), 1, 'its stock is free again (the first order keeps its own)');
select is((select used_count from public.coupons where code = 'PAYTEN'), 0, 'the discount code can be used again');
select is((select count(*)::int from public.cart_items ci join public.carts c on c.id = ci.cart_id where c.user_id = '00000000-0000-0000-0000-0000000000b1'), 1, 'the shirt is back in the cart');

-- ...and then the money arrives after all
select is(public.record_razorpay_payment('order_B', 'pay_late', 246100, 'INR'), 'refund', 'a late payment is sent back');
select is(public.record_razorpay_payment('order_B', 'pay_late', 246100, 'INR'), 'refund', '...and asked for again until the refund has worked');
select public.record_razorpay_refund('pay_late', 246100);
select is(public.record_razorpay_payment('order_B', 'pay_late', 246100, 'INR'), 'already_paid', '...but never refunded twice');

-- 3. The customer changes their mind
insert into o values (3, pg_temp.online_order());
select is(public.cancel_unpaid_order('00000000-0000-0000-0000-0000000000b2', (select id from o where n = 3)), false, 'nobody else can cancel it');
select is(public.cancel_unpaid_order('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 3)), true, 'the customer can cancel an unpaid order');

-- Webhook messages are handled once, and retried after a failure
select public.begin_webhook_event('evt_1', 'payment.captured', '{}');
select public.finish_webhook_event('evt_1', 'Database was busy');
select is(public.begin_webhook_event('evt_1', 'payment.captured', '{}'), true, 'a failed message is tried again');
select public.finish_webhook_event('evt_1');
select is(public.begin_webhook_event('evt_1', 'payment.captured', '{}'), false, 'a handled message is ignored');

-- Cancelling the refunded first order
select lives_ok($$update public.orders set status = 'cancelled' where id = (select id from o where n = 1)$$, 'a refunded order can be cancelled');
select is((select reserved_quantity from public.product_variants where sku = 'PAY-M'), 0, '...which puts its stock back');

select * from finish();
rollback;
