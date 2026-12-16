-- Staff notifications: which events create them, for whom, and who can read them.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'boss@note.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'helper@note.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'buyer@note.test');
insert into public.user_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'), ('00000000-0000-0000-0000-0000000000a2', 'staff');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-000000000007', 'Note Shirt', 'note-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity, low_stock_threshold) values
  ('22222222-0000-0000-0000-000000000007', '11111111-0000-0000-0000-000000000007', 'NOTE-M', 'M', 'Flax', 2625, 50, 5);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-000000000007', '00000000-0000-0000-0000-0000000000b1', 'Bina Shah', '9876543210', '1 Road', 'Surat', 'Gujarat', '395003');
update public.store_settings set online_enabled = true, cod_enabled = true;

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.as_owner() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
create function pg_temp.place(p_method public.payment_method) returns uuid language plpgsql as $$
declare v uuid;
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
  insert into public.carts default values on conflict (user_id) do nothing;
  insert into public.cart_items (cart_id, variant_id, quantity)
    select id, '22222222-0000-0000-0000-000000000007', 1 from public.carts on conflict do nothing;
  v := (public.place_order('33333333-0000-0000-0000-000000000007', p_method, null) ->> 'order_id')::uuid;
  perform pg_temp.as_owner();
  return v;
end $$;
-- "type:title" of everything one person has been told, oldest first.
create function pg_temp.told(p_user uuid) returns text language sql as $$
  select coalesce(string_agg(type || ':' || title, ' | ' order by created_at, type), '')
    from public.notifications where user_id = p_user
$$;
create function pg_temp.paise(p_rzp text) returns bigint language sql as $$
  select round(amount * 100)::bigint from public.payments where razorpay_order_id = p_rzp
$$;
create temp table o (n int primary key, id uuid);
create temp table seen (who text primary key, n int);
grant select on o to authenticated;
grant insert on seen to authenticated;

-- 1. Cash on Delivery: every staff member hears about it at once, the customer does not.
insert into o values (1, pg_temp.place('cod'));
select is((select count(*)::int from public.notifications where type = 'new_order' and data ->> 'order_id' = (select id from o where n = 1)::text
           and user_id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2')),
  2, 'a COD order notifies the admin and the staff member');
select is((select body || ' / ' || (data ->> 'customer') from public.notifications
            where user_id = '00000000-0000-0000-0000-0000000000a1' and type = 'new_order'),
  'Cash on Delivery / Bina Shah', 'the notice says how it was paid and who ordered');
select is(pg_temp.told('00000000-0000-0000-0000-0000000000b1'), '', 'customers get no staff notifications');
delete from public.notifications;

-- 2. Online: nothing until paid; the first failure only; then a new order once paid.
insert into o values (2, pg_temp.place('razorpay'));
select public.attach_razorpay_order((select id from o where n = 2), 'order_note2');
select is(pg_temp.told('00000000-0000-0000-0000-0000000000a1'), '', 'an unpaid online order is not news yet');
select public.record_razorpay_failure('order_note2', 'Card declined by bank');
select public.record_razorpay_failure('order_note2', 'Card declined again');
select is((select string_agg(type || ':' || body, ' | ') from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'),
  'payment_failed:Card declined by bank', 'only the first failed attempt is reported');
delete from public.notifications;
select public.record_razorpay_payment('order_note2', 'pay_note2', pg_temp.paise('order_note2'), 'INR');
select is((select type || ':' || body from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'),
  'new_order:Paid online', 'a paid online order notifies staff');
select public.record_razorpay_payment('order_note2', 'pay_note2', pg_temp.paise('order_note2'), 'INR');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'the same payment arriving twice is reported once');
delete from public.notifications;

-- 3. A part refund, then the admin cancels: the other staff member is told a refund is due.
select public.record_razorpay_refund('pay_note2', 10000);
select matches((select title || ' / ' || (data ->> 'amount') from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'),
  '^Part refund: MAE-[0-9]+ / 100', 'a part refund is reported with the amount sent back');
delete from public.notifications;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.orders set status = 'cancelled' where id = (select id from o where n = 2);
select pg_temp.as_owner();
select is(pg_temp.told('00000000-0000-0000-0000-0000000000a1'), '', 'the person who cancelled is not told about it');
select is((select type || ':' || (data ->> 'refund_due') from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a2'),
  'order_cancelled:true', 'other staff are told, with a refund due for a paid order');
delete from public.notifications;

-- 4. Unpaid online orders that lapse are not news; paying late is, as an automatic refund.
insert into o values (3, pg_temp.place('razorpay'));
select public.attach_razorpay_order((select id from o where n = 3), 'order_note3');
select public.cancel_unpaid_order('00000000-0000-0000-0000-0000000000b1', (select id from o where n = 3));
select is(pg_temp.told('00000000-0000-0000-0000-0000000000a1'), '', 'a lapsed unpaid order makes no notification');
select is(public.record_razorpay_payment('order_note3', 'pay_note3', pg_temp.paise('order_note3'), 'INR'), 'refund', 'late payment is refused');
select is(pg_temp.told('00000000-0000-0000-0000-0000000000a1'), '', 'a late payment is not a new order');
select public.record_razorpay_refund('pay_note3', pg_temp.paise('order_note3'));
select is((select body from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and type = 'refund'),
  'Paid after the order lapsed, so the money was sent back automatically', 'the automatic refund is explained');
delete from public.notifications;

-- 5. COD cancelled by staff: the admin hears about it.
insert into o values (4, pg_temp.place('cod'));
delete from public.notifications;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
update public.orders set status = 'cancelled' where id = (select id from o where n = 4);
select pg_temp.as_owner();
select is(pg_temp.told('00000000-0000-0000-0000-0000000000a1'), 'order_cancelled:Order cancelled: ' || (select order_number from public.orders where id = (select id from o where n = 4)),
  'a cancelled COD order notifies the admin');
delete from public.notifications;

-- 6. Low stock and reviews.
update public.product_variants set stock_quantity = 3 where id = '22222222-0000-0000-0000-000000000007';
select is((select title || ' / ' || body from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'),
  'Low stock: Note Shirt / Flax · M · 2 left', 'low stock names the product, colour, size and what is free to sell (order 1 holds one)');
update public.product_variants set stock_quantity = 2 where id = '22222222-0000-0000-0000-000000000007';
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'), 1,
  'low stock is reported once, not on every sale');
delete from public.notifications;
insert into public.reviews (product_id, user_id, reviewer_name, rating) values
  ('11111111-0000-0000-0000-000000000007', '00000000-0000-0000-0000-0000000000b1', 'Bina', 5);
select is((select title || ' / ' || body from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1'),
  'New review to approve / 5★ · Note Shirt', 'a new review waiting for approval is reported');

-- 7. Each person sees and marks only their own.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
insert into seen values ('helper sees', (select count(*)::int from public.notifications));
update public.notifications set read_at = now();
select pg_temp.as_owner();
select is((select n from seen where who = 'helper sees'), 1, 'staff see only their own notifications');
select is((select count(*)::int from public.notifications where read_at is null), 1,
  'marking all as read touches only your own, not the admin''s');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b1');
insert into seen values ('buyer sees', (select count(*)::int from public.notifications));
select pg_temp.as_owner();
select is((select n from seen where who = 'buyer sees'), 0, 'customers cannot see staff notifications');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select throws_ok($$insert into public.notifications (user_id, type, title) values ('00000000-0000-0000-0000-0000000000a1', 'x', 'fake')$$,
  '42501', null, 'nobody can write notifications from the browser');
select pg_temp.as_owner();

select * from finish();
rollback;
