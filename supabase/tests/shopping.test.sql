-- Checkout, stock reservation, coupons and order inventory. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- Fixtures: admin, staff, two customers; one product with two sizes
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@shop.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'staff@shop.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'alice@shop.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@shop.test');
insert into public.user_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin'), ('00000000-0000-0000-0000-0000000000a2', 'staff');
insert into public.products (id, name, slug, status) values ('11111111-0000-0000-0000-000000000001', 'Shop Shirt', 'shop-shirt', 'active');
insert into public.product_variants (id, product_id, sku, size, color_name, price, stock_quantity) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'SHOP-M', 'M', 'Flax', 1000, 3),
  ('22222222-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'SHOP-L', 'L', 'Flax', 1500, 10);
insert into public.addresses (id, user_id, full_name, phone, line1, city, state, pincode) values
  ('33333333-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'Alice', '9876543210', '1 Road', 'Pune', 'Maharashtra', '411001'),
  ('33333333-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b2', 'Bob', '9876543210', '2 Road', 'Pune', 'Maharashtra', '411001');
insert into public.coupons (code, discount_type, discount_value, max_discount, min_order_amount, usage_limit) values
  ('TEN', 'percentage', 10, 150, 500, 5), ('BIG', 'fixed', 100, null, 9000, null);

-- Alice shops
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}';
insert into public.carts default values;
insert into public.cart_items (cart_id, variant_id, quantity)
  select id, '22222222-0000-0000-0000-000000000001', 2 from public.carts;

select is((public.checkout_quote() ->> 'subtotal')::numeric, 2000::numeric, 'quote: subtotal comes from database prices');
select is((public.checkout_quote() ->> 'shipping')::numeric, 0::numeric, 'quote: shipping is free (no payment method chosen yet)');
select is((public.checkout_quote('ten') ->> 'discount')::numeric, 150::numeric, 'quote: percentage discount is capped, code is case-insensitive');
select is(public.checkout_quote('BIG') ->> 'coupon_error', 'Spend ₹9000 or more to use this code.', 'quote: minimum order enforced');
select is(public.checkout_quote('NOPE') ->> 'coupon_error', 'This code is not valid.', 'quote: unknown code');
update public.cart_items set quantity = 3;
select is((public.checkout_quote() ->> 'cod_fee')::numeric, 150::numeric, 'quote: tells the checkout page the Cash on Delivery fee');
update public.cart_items set quantity = 4;
select throws_ok($$select public.place_order('33333333-0000-0000-0000-000000000001', 'cod')$$, 'P0001', 'CART_CHANGED', 'cannot order more than is in stock');
update public.cart_items set quantity = 2;
select throws_ok($$select public.place_order('33333333-0000-0000-0000-000000000002', 'cod')$$, '22023', 'Choose a delivery address', 'cannot use another customer''s address');
select throws_ok($$select public.place_order('33333333-0000-0000-0000-000000000001', 'razorpay')$$, '22023', null, 'online payment is not available yet');

-- Place the order with a coupon
select is(public.place_order('33333333-0000-0000-0000-000000000001', 'cod', 'TEN', '44444444-0000-0000-0000-000000000001') ->> 'already_placed', 'false', 'order is placed');
select is((select grand_total || '/' || shipping_fee from public.orders), '2000.00/150.00', 'COD order total = 2000 - 150 discount + 150 COD fee');
select is((select count(*)::int from public.order_items where product_name = 'Shop Shirt' and unit_price = 1000 and quantity = 2), 1, 'order item keeps a price snapshot');
select is((select count(*)::int from public.cart_items), 0, 'cart is emptied');
select is(public.place_order('33333333-0000-0000-0000-000000000001', 'cod', 'TEN', '44444444-0000-0000-0000-000000000001') ->> 'already_placed', 'true', 'a repeated request returns the same order');
select is((select count(*)::int from public.orders), 1, '...and creates no second order');
select is((select status::text from public.payments), 'pending', 'cash payment starts pending');

reset role;
select is((select reserved_quantity from public.product_variants where sku = 'SHOP-M'), 2, 'stock is reserved for the order');
select is((select used_count from public.coupons where code = 'TEN'), 1, 'coupon use is counted');

-- Bob cannot take the units Alice reserved
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}';
insert into public.carts default values;
insert into public.cart_items (cart_id, variant_id, quantity) select id, '22222222-0000-0000-0000-000000000001', 2 from public.carts;
select throws_ok($$select public.place_order('33333333-0000-0000-0000-000000000002', 'cod')$$, 'P0001', 'CART_CHANGED', 'reserved units cannot be oversold');
select is((select count(*)::int from public.orders), 0, 'a customer cannot see other customers'' orders');
select results_eq($$with u as (update public.store_settings set cod_fee = 0 returning 1) select count(*)::int from u$$, array[0], 'customer cannot change settings');

-- Staff move Alice's order along
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select throws_ok($$select public.mark_cod_collected((select id from public.orders))$$, '23514', null, 'cash cannot be collected before shipping');
update public.orders set status = 'confirmed';
update public.orders set status = 'processing';
update public.orders set status = 'shipped';
select is((select stock_quantity || '/' || reserved_quantity from public.product_variants where sku = 'SHOP-M'), '1/0', 'shipping turns the reservation into a sale');
select is((select count(*)::int from public.inventory_movements where movement_type = 'sale' and quantity_change = -2), 1, 'the sale is in the audit trail');
select lives_ok($$select public.mark_cod_collected((select id from public.orders))$$, 'cash can be marked collected after shipping');
select is((select status::text from public.payments), 'paid', 'payment is marked paid');

-- Cancellation releases stock and the payment
reset role;
insert into public.orders (id, user_id, payment_method, subtotal, grand_total, shipping_address)
  values ('55555555-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'cod', 1500, 1500, '{}');
insert into public.payments (order_id, method, amount) values ('55555555-0000-0000-0000-000000000001', 'cod', 1500);
update public.product_variants set reserved_quantity = 1 where sku = 'SHOP-L';
insert into public.inventory_reservations (order_id, variant_id, quantity, status, expires_at)
  values ('55555555-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 1, 'confirmed', now());
update public.orders set status = 'cancelled', cancel_reason = 'Customer asked' where id = '55555555-0000-0000-0000-000000000001';
select is((select reserved_quantity from public.product_variants where sku = 'SHOP-L'), 0, 'cancelling releases the reserved units');
select is((select status::text from public.payments where order_id = '55555555-0000-0000-0000-000000000001'), 'cancelled', 'cancelling cancels the pending payment');

-- Admin settings
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select lives_ok($$update public.store_settings set cod_fee = 120$$, 'admin can change settings');

select * from finish();
rollback;
