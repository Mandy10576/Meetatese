-- Whole-rupee discounts and the Cash on Delivery limits. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'carol@limits.test');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-0000000000c1', 'Limit Shirt', 'limit-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity) values
  ('22222222-0000-0000-0000-0000000000c1', '11111111-0000-0000-0000-0000000000c1', 'LIM-M', 'M', 'Flax', 2625, 100);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'Carol', '9876543210', '1 Road', 'Surat', 'Gujarat', '394230');
insert into public.coupons (code, discount_type, discount_value, per_user_limit) values ('FIVE', 'percentage', 5, 100), ('CAPPED', 'percentage', 10, 100);
update public.coupons set max_discount = 100.40 where code = 'CAPPED';
update public.store_settings set online_enabled = true, cod_enabled = true;

-- Carol fills her cart with n shirts and orders
create function pg_temp.order_as_carol(p_method public.payment_method, p_units int, p_coupon text default null) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}', true);
  insert into public.carts default values on conflict (user_id) do nothing;
  delete from public.cart_items;
  insert into public.cart_items (cart_id, variant_id, quantity) select id, '22222222-0000-0000-0000-0000000000c1', p_units from public.carts;
  v := public.place_order('33333333-0000-0000-0000-0000000000c1', p_method, p_coupon, gen_random_uuid());
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

-- 1. Discounts are whole rupees, so the total shown is the total charged
create temp table r (n int primary key, v jsonb);
insert into r values (1, pg_temp.order_as_carol('cod', 1, 'FIVE'));
select is((select discount_total || '/' || grand_total from public.orders where id = ((select v from r where n = 1) ->> 'order_id')::uuid),
  '131.00/2644.00', '5% of 2,625 is 131, not 131.25, and the total is 2,644 (with the 150 COD fee)');
select is((select amount from public.payments where order_id = ((select v from r where n = 1) ->> 'order_id')::uuid), 2644.00::numeric, 'the payment asks for the same 2,644');
insert into r values (2, pg_temp.order_as_carol('razorpay', 1, 'CAPPED'));
select is((select discount_total from public.orders where id = ((select v from r where n = 2) ->> 'order_id')::uuid), 100.00::numeric, 'a capped discount is whole rupees too');

-- 2. At most 5 shirts in a cash order; paying online has no such limit
select throws_ok($$select pg_temp.order_as_carol('cod', 6)$$, '22023',
  'Cash on Delivery is available for up to 5 shirts per order. Please pay online for larger orders.', 'a cash order of 6 shirts is refused');
reset role;
select lives_ok($$select pg_temp.order_as_carol('razorpay', 6)$$, 'the same 6 shirts can be paid online');
reset role;
select lives_ok($$select pg_temp.order_as_carol('cod', 5)$$, 'a cash order of 5 shirts is fine');
reset role;

-- 3. At most 3 open cash orders per account (order 1, the 5 shirts, and one more)
select lives_ok($$select pg_temp.order_as_carol('cod', 1)$$, 'a third open cash order is fine');
reset role;
select throws_ok($$select pg_temp.order_as_carol('cod', 1)$$, '22023',
  'You already have 3 Cash on Delivery orders on the way. Please pay online, or wait for one to arrive.', 'a fourth open cash order is refused');
reset role;
select is((select count(*)::int from public.orders where user_id = '00000000-0000-0000-0000-0000000000c1' and payment_method = 'cod'), 3, 'nothing was saved for the refused order');
select lives_ok($$select pg_temp.order_as_carol('razorpay', 1)$$, 'she can still pay online');
reset role;

-- Delivered and cancelled orders no longer count
update public.orders set status = 'cancelled', cancel_reason = 'test' where id = ((select v from r where n = 1) ->> 'order_id')::uuid;
select lives_ok($$select pg_temp.order_as_carol('cod', 1)$$, 'after one is cancelled she can order with cash again');
reset role;
select is((select count(*)::int from public.orders where user_id = '00000000-0000-0000-0000-0000000000c1' and payment_method = 'cod' and status = 'pending'), 3, 'three open cash orders again');

select * from finish();
rollback;
