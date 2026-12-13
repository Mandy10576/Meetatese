-- Order emails: what gets queued, once, and who can see the queue. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@mail.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'alice@mail.test');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a1', 'admin');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-000000000001', 'Mail Shirt', 'mail-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'MAIL-M', 'M', 'Flax', 2625, 50);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'Alice Rao', '9876543210', '1 Road', 'Pune', 'Maharashtra', '411001');
update public.store_settings set online_enabled = true, cod_enabled = true;

create function pg_temp.place(p_method public.payment_method) returns uuid language plpgsql as $$
declare v uuid;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true);
  insert into public.carts default values on conflict (user_id) do nothing;
  insert into public.cart_items (cart_id, variant_id, quantity)
    select id, '22222222-0000-0000-0000-000000000001', 1 from public.carts on conflict do nothing;
  v := (public.place_order('33333333-0000-0000-0000-000000000001', p_method, null) ->> 'order_id')::uuid;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;
create function pg_temp.kinds(p_order uuid) returns text language sql as $$
  select coalesce(string_agg(kind, ',' order by kind), '') from public.email_outbox where order_id = p_order
$$;
create function pg_temp.paise(p_rzp text) returns bigint language sql as $$
  select round(amount * 100)::bigint from public.payments where razorpay_order_id = p_rzp
$$;
create temp table o (n int primary key, id uuid);
grant select on o to authenticated;

-- 1. Cash on Delivery: thank-you + shop alert at once
insert into o values (1, pg_temp.place('cod'));
select is(pg_temp.kinds((select id from o where n = 1)), 'order_placed,shop_new_order', 'a COD order queues the thank-you and the shop alert');
select is((select recipient from public.email_outbox where order_id = (select id from o where n = 1) and kind = 'order_placed'), 'alice@mail.test', 'the thank-you goes to the customer');
select is((select recipient from public.email_outbox where order_id = (select id from o where n = 1) and kind = 'shop_new_order'), null, 'the alert goes to the shop');
select is((select count(*)::int from public.email_outbox where status = 'pending'), 2, 'both wait to be sent');

update public.orders set status = 'confirmed' where id = (select id from o where n = 1);
update public.orders set status = 'processing' where id = (select id from o where n = 1);
select is(pg_temp.kinds((select id from o where n = 1)), 'order_placed,shop_new_order', 'confirming and packing send nothing');
update public.orders set status = 'shipped' where id = (select id from o where n = 1);
select is(pg_temp.kinds((select id from o where n = 1)), 'order_placed,order_shipped,shop_new_order', 'shipping queues the shipped email');
update public.orders set status = 'delivered' where id = (select id from o where n = 1);
select is(pg_temp.kinds((select id from o where n = 1)), 'order_delivered,order_placed,order_shipped,shop_new_order', 'delivery queues the delivered email');
update public.orders set status = 'return_requested' where id = (select id from o where n = 1);
update public.orders set status = 'delivered' where id = (select id from o where n = 1);
select is((select count(*)::int from public.email_outbox where order_id = (select id from o where n = 1) and kind = 'order_delivered'), 1, 'delivered twice still sends one email');

-- 2. A COD order cancelled before shipping
insert into o values (2, pg_temp.place('cod'));
update public.orders set status = 'cancelled', cancel_reason = 'Out of stock' where id = (select id from o where n = 2);
select is(pg_temp.kinds((select id from o where n = 2)), 'order_cancelled,order_placed,shop_new_order', 'a cancelled COD order gets the cancelled email');

-- 3. Online: nothing until the money arrives
insert into o values (3, pg_temp.place('razorpay'));
select is(pg_temp.kinds((select id from o where n = 3)), '', 'an unpaid online order sends nothing');
select public.attach_razorpay_order((select id from o where n = 3), 'order_M3');
select public.record_razorpay_failure('order_M3', 'Card declined');
select is(pg_temp.kinds((select id from o where n = 3)), '', 'a failed attempt sends nothing');
select is(public.record_razorpay_payment('order_M3', 'pay_M3', pg_temp.paise('order_M3'), 'INR'), 'paid', 'payment recorded');
select is(pg_temp.kinds((select id from o where n = 3)), 'order_placed,shop_new_order', 'payment queues the thank-you and the shop alert');
select is(public.record_razorpay_payment('order_M3', 'pay_M3', pg_temp.paise('order_M3'), 'INR'), 'already_paid', 'the same payment again');
select is((select count(*)::int from public.email_outbox where order_id = (select id from o where n = 3)), 2, '...queues nothing new');

-- A paid order cancelled by staff, then refunded in two parts
update public.orders set status = 'cancelled', cancel_reason = 'Customer asked' where id = (select id from o where n = 3);
select is(pg_temp.kinds((select id from o where n = 3)), 'order_cancelled,order_placed,shop_new_order', 'a cancelled paid order gets the cancelled email');
select public.record_razorpay_refund('pay_M3', 100000);
select is((select (data ->> 'amount')::numeric from public.email_outbox where order_id = (select id from o where n = 3) and kind = 'refund_processed'), 1000.00, 'a part refund emails its amount');
select public.record_razorpay_refund('pay_M3', 100000);
select is((select count(*)::int from public.email_outbox where order_id = (select id from o where n = 3) and kind = 'refund_processed'), 1, 'the same refund reported again sends nothing');
select public.record_razorpay_refund('pay_M3', pg_temp.paise('order_M3'));
select is((select string_agg((data ->> 'amount'), ',' order by (data ->> 'amount')::numeric) from public.email_outbox where order_id = (select id from o where n = 3) and kind = 'refund_processed'), (select '1000.00,' || (amount - 1000)::numeric(12,2) from public.payments where razorpay_order_id = 'order_M3'), 'the rest of the refund gets its own email');

-- 4. An online order that lapses unpaid, then is paid late
insert into o values (4, pg_temp.place('razorpay'));
select public.attach_razorpay_order((select id from o where n = 4), 'order_M4');
update public.payments set expires_at = now() - interval '1 minute' where razorpay_order_id = 'order_M4';
select is(private.expire_unpaid_orders(), 1, 'the unpaid order lapses');
select is(pg_temp.kinds((select id from o where n = 4)), '', 'a lapsed unpaid order sends no cancelled email');
select is(public.record_razorpay_payment('order_M4', 'pay_M4', pg_temp.paise('order_M4'), 'INR'), 'refund', 'a late payment must be refunded');
select is(pg_temp.kinds((select id from o where n = 4)), '', 'a late payment does not count as an order');
select public.record_razorpay_refund('pay_M4', pg_temp.paise('order_M4'));
select is((select data ->> 'late_payment' from public.email_outbox where order_id = (select id from o where n = 4) and kind = 'refund_processed'), 'true', 'the refund email explains the late payment');

-- 5. Who can see and use the queue
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select is((select count(*)::int from public.email_outbox), 0, 'customers cannot see the email queue');
select throws_ok($$select public.claim_emails(10)$$, '42501', null, 'customers cannot take emails from the queue');
select throws_ok($$select public.finish_email(gen_random_uuid())$$, '42501', null, 'customers cannot mark emails sent');
select throws_ok($$insert into public.email_outbox (kind, order_id, recipient, dedupe_key) values ('order_placed', (select id from o where n = 1), 'x@y.z', 'x')$$, '42501', null, 'customers cannot queue emails');
select throws_ok($$select private.kick_email_worker()$$, '42501', null, 'customers cannot wake the sender');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select ok((select count(*) from public.email_outbox) > 0, 'staff can see which emails went out');
select throws_ok($$select data from public.email_outbox limit 1$$, '42501', null, '...but not the internal details');
reset role;
set local request.jwt.claims = '';

-- 6. Sending
select is(jsonb_array_length(public.claim_emails(3)), 3, 'the sender takes a batch');
select is((select count(*)::int from public.email_outbox where status = 'sending'), 3, '...and marks it as being sent');
select is((select (e -> 'order' ->> 'number') is not null and jsonb_array_length(e -> 'order' -> 'items') = 1
             and e -> 'order' -> 'address' ->> 'full_name' = 'Alice Rao'
           from jsonb_array_elements(public.claim_emails(1)) e), true, 'each email comes with its order, items and address');
select is(jsonb_array_length(public.claim_emails(50)) + 4, (select count(*)::int from public.email_outbox), 'an email being sent is not taken twice');

create temp table ids as select id, row_number() over (order by created_at, id) as n from public.email_outbox;
select public.finish_email((select id from ids where n = 1), 're_1');
select is((select status || '/' || provider_id from public.email_outbox where id = (select id from ids where n = 1)), 'sent/re_1', 'a sent email is recorded');
select public.finish_email((select id from ids where n = 2), null, 'Resend 500: down');
select ok((select status = 'pending' and next_attempt_at > now() and last_error like 'Resend 500%' from public.email_outbox where id = (select id from ids where n = 2)), 'a failure is retried later');
select public.finish_email((select id from ids where n = 3), null, 'Resend 422: bad address', true);
select is((select status from public.email_outbox where id = (select id from ids where n = 3)), 'failed', 'a bad address is given up at once');
update public.email_outbox set attempts = 6 where id = (select id from ids where n = 4);
select public.finish_email((select id from ids where n = 4), null, 'Resend 500: down');
select is((select status from public.email_outbox where id = (select id from ids where n = 4)), 'failed', 'after six tries it is given up');
select public.finish_email((select id from ids where n = 1), null, 'late error');
select is((select status from public.email_outbox where id = (select id from ids where n = 1)), 'sent', 'a sent email cannot be reopened');

-- 7. Waking the sender
select is((select count(*)::int from net.http_request_queue), 0, 'without the Vault secrets nobody is called');
select vault.create_secret('http://127.0.0.1:9/functions/v1/send-emails', 'email_worker_url');
select vault.create_secret('test-secret', 'email_worker_secret');
insert into o values (5, pg_temp.place('cod'));
select ok((select count(*) from net.http_request_queue where url like '%/send-emails') >= 1, 'a new email wakes the sender');

select * from finish();
rollback;
