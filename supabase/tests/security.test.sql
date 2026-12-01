-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- Structure
select is((select count(*)::int from pg_tables where schemaname = 'public'), 24, '24 tables exist');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0, 'RLS on every table');

-- Fixtures: an admin and two customers
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@test.local', '{}'),
  ('00000000-0000-0000-0000-00000000000b', 'alice@test.local', '{"role": "admin"}'),
  ('00000000-0000-0000-0000-00000000000c', 'bob@test.local', '{}');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'admin');

select is((select count(*)::int from public.user_roles
  where user_id = '00000000-0000-0000-0000-00000000000b' and role <> 'customer'), 0,
  'signup metadata cannot grant a role');

insert into public.products (id, name, slug, status) values
  ('10000000-0000-0000-0000-000000000001', 'Live', 'test-live', 'active'),
  ('10000000-0000-0000-0000-000000000002', 'Hidden', 'test-hidden', 'draft');
insert into public.product_variants (id, product_id, sku, size, color_name, price) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'TEST-M', 'M', 'Flax', 1000);
insert into public.addresses (user_id, full_name, phone, line1, city, state, pincode) values
  ('00000000-0000-0000-0000-00000000000c', 'Bob', '9876543210', '1 Test Road', 'Pune', 'Maharashtra', '411001');
insert into public.orders (id, user_id, payment_method, subtotal, grand_total, shipping_address) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'cod', 1000, 1000, '{}');

-- Visitor
set local role anon;
select is((select count(*)::int from public.products where slug like 'test-%'), 1, 'visitors see only live products');
select throws_ok('select * from public.orders', '42501', null, 'visitors cannot read orders');
select throws_ok('select user_id from public.reviews', '42501', null, 'visitors cannot read reviewer ids');

-- Customer Alice
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is((select count(*)::int from public.profiles), 1, 'customer sees only own profile');
select is((select count(*)::int from public.addresses), 0, 'customer cannot see others'' addresses');
select is((select count(*)::int from public.orders), 0, 'customer cannot see others'' orders');
select throws_ok($$insert into public.user_roles (user_id, role)
  values ('00000000-0000-0000-0000-00000000000b', 'admin')$$, '42501', null, 'cannot make self admin');
select throws_ok($$update public.profiles set is_active = false
  where id = '00000000-0000-0000-0000-00000000000b'$$, '42501', null, 'cannot change account status');
select results_eq($$with u as (update public.product_variants set price = 1 returning 1)
  select count(*)::int from u$$, array[0], 'cannot change prices');
select throws_ok('update public.product_variants set stock_quantity = 99', '42501', null, 'cannot change stock');
select throws_ok($$select public.adjust_inventory('20000000-0000-0000-0000-000000000001', 5, 'x')$$,
  '42501', null, 'cannot adjust inventory');
select throws_ok($$insert into public.orders (payment_method, subtotal, grand_total, shipping_address)
  values ('cod', 1, 1, '{}')$$, '42501', null, 'cannot create orders directly');
select lives_ok($$insert into public.reviews (product_id, reviewer_name, rating)
  values ('10000000-0000-0000-0000-000000000001', 'Alice', 5)$$, 'customer can review');
select is((select status::text from public.reviews), 'pending', 'review starts pending');

select throws_ok($$insert into storage.objects (bucket_id, name) values ('product-images', 'x.png')$$,
  '42501', null, 'customer cannot upload product images');

insert into public.addresses (full_name, phone, line1, city, state, pincode, is_default) values
  ('Alice', '9876543210', '2 Test Road', 'Pune', 'Maharashtra', '411001', true),
  ('Alice', '9876543210', '3 Test Road', 'Pune', 'Maharashtra', '411001', true);
select is((select count(*)::int from public.addresses where is_default), 1, 'only one default address');
select results_eq($$with u as (update public.addresses set city = 'X1' where full_name = 'Bob' returning 1)
  select count(*)::int from u$$, array[0], 'cannot edit others'' addresses');
select throws_ok($$insert into public.addresses (user_id, full_name, phone, line1, city, state, pincode)
  values ('00000000-0000-0000-0000-00000000000c', 'Eve', '9876543210', '4 Road', 'Pune', 'Maharashtra', '411001')$$,
  '42501', null, 'cannot add an address for someone else');
select throws_ok($$insert into public.addresses (full_name, phone, line1, city, state, pincode)
  values ('Alice', '9876543210', '5 Road', 'Pune', 'Maharashtra', '011001')$$, '23514', null, 'invalid pincode rejected');

-- Admin
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select is(public.adjust_inventory('20000000-0000-0000-0000-000000000001', 10, 'opening stock'), 10,
  'staff can add stock');
select throws_ok($$select public.adjust_inventory('20000000-0000-0000-0000-000000000001', -11, 'oversell')$$,
  '23514', null, 'stock cannot go negative');
select is((select count(*)::int from public.inventory_movements), 1, 'movement is recorded');
select lives_ok($$select public.adjust_inventory('20000000-0000-0000-0000-000000000001', -8, 'damaged', 'damage')$$,
  'staff can remove stock');
select is((select count(*)::int from public.notifications where type = 'low_stock'), 1, 'low stock is notified');
select throws_ok($$update public.orders set status = 'delivered'
  where id = '30000000-0000-0000-0000-000000000001'$$, '23514', null, 'invalid status jump is blocked');

select * from finish();
rollback;
