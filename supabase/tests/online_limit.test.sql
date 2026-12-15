-- One account may hold at most 3 online orders waiting for payment, so it cannot starve stock.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'cara@lim.test');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-000000000009', 'Lim Shirt', 'lim-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity) values
  ('22222222-0000-0000-0000-000000000009', '11111111-0000-0000-0000-000000000009', 'LIM-M', 'M', 'Flax', 2625, 50);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-000000000009', '00000000-0000-0000-0000-0000000000c1', 'Cara', '9876543210', '1 Road', 'Pune', 'Maharashtra', '411001');
update public.store_settings set online_enabled = true;

-- Place one online order as Cara, returning the order id.
create function pg_temp.cara_online() returns uuid language plpgsql as $$
declare v uuid;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000c1", "role": "authenticated"}', true);
  insert into public.carts default values on conflict (user_id) do nothing;
  insert into public.cart_items (cart_id, variant_id, quantity)
    select id, '22222222-0000-0000-0000-000000000009', 1 from public.carts on conflict do nothing;
  v := (public.place_order('33333333-0000-0000-0000-000000000009', 'razorpay', null) ->> 'order_id')::uuid;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
  return v;
end $$;

create temp table lim (n int primary key, id uuid);
insert into lim values (1, pg_temp.cara_online());
insert into lim values (2, pg_temp.cara_online());
insert into lim values (3, pg_temp.cara_online());
select is((select count(*)::int from lim), 3, 'three online orders waiting for payment are allowed');
select throws_ok($$select pg_temp.cara_online()$$, '22023',
  'You have 3 online orders waiting for payment. Please pay for one, or wait a few minutes, before starting another.',
  'a fourth unpaid online order is refused');

-- Paying one frees a slot: a paid order (awaiting staff confirmation) no longer counts.
select public.attach_razorpay_order((select id from lim where n = 1), 'order_lim1');
select public.record_razorpay_payment('order_lim1', 'pay_lim1',
  (select round(amount * 100)::bigint from public.payments where razorpay_order_id = 'order_lim1'), 'INR');
select is((select o.status::text || '/' || p.status from public.orders o join public.payments p on p.order_id = o.id where o.id = (select id from lim where n = 1)),
  'pending/paid', 'the paid order still waits for staff to confirm it');
select isnt(pg_temp.cara_online(), null, 'after one is paid, a new online order is allowed again');

-- An expired hold does not count either: it is as good as gone.
select throws_ok($$select pg_temp.cara_online()$$, '22023', null, 'back at the cap, the next is refused');
update public.payments set expires_at = now() - interval '1 minute'
 where order_id in (select id from lim where n in (2, 3));
select isnt(pg_temp.cara_online(), null, 'once old holds expire, a new online order is allowed');

select * from finish();
rollback;
