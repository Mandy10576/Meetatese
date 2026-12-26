-- 1. New selling price: Rs 2,625 for every size of the 11 pure linen shirts, inclusive of taxes.
--    Orders already placed keep the price they were placed at.
-- 2. Shipping: prepaid (online) orders always ship free. Cash on Delivery orders pay a flat
--    Rs 150 fee per order, kept in store_settings.cod_fee so an admin can change it.
--    The fee is stored in orders.shipping_fee, so order totals keep adding up the same way.
--    free_shipping_threshold and shipping_fee in store_settings are no longer used.
-- price_cart gains the payment method; place_order passes it. Otherwise both are unchanged
-- from 20261214000100_checkout_limits.sql and 20261215000200_online_order_limit.sql.

update public.product_variants v
set price = 2625
from public.products p
where p.id = v.product_id
  and p.slug like '%-pure-linen-shirt-men';

alter table public.store_settings
  add column cod_fee numeric(12, 2) not null default 150 check (cod_fee >= 0);
grant update (cod_fee) on public.store_settings to authenticated;

drop function private.price_cart(uuid, text);
create function private.price_cart(p_user uuid, p_coupon text, p_method public.payment_method default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s          public.store_settings%rowtype;
  v_lines    jsonb;
  v_issues   jsonb;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := 0;
  v_shipping numeric(12, 2) := 0;
  v_code     text := upper(trim(coalesce(p_coupon, '')));
  c          public.coupons%rowtype;
  v_error    text;
  v_applied  boolean := false;
begin
  select * into s from public.store_settings;

  with l as (
    select ci.variant_id, v.product_id, p.name as product_name, v.sku, v.size, v.color_name,
           v.price, ci.quantity,
           greatest(v.stock_quantity - v.reserved_quantity, 0) as available,
           (v.is_active and p.status = 'active') as sellable,
           (select i.storage_path from public.product_images i
             where i.product_id = p.id
             order by (i.color_name is not distinct from v.color_name) desc, i.is_primary desc, i.sort_order
             limit 1) as image
      from public.carts cart
      join public.cart_items ci on ci.cart_id = cart.id
      join public.product_variants v on v.id = ci.variant_id
      join public.products p on p.id = v.product_id
     where cart.user_id = p_user
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'variant_id', variant_id, 'product_id', product_id, 'name', product_name, 'sku', sku,
           'size', size, 'color', color_name, 'unit_price', price, 'quantity', quantity,
           'available', available, 'image', image) order by product_name, color_name, size), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object(
           'variant_id', variant_id, 'name', product_name, 'size', size, 'color', color_name,
           'available', case when sellable then available else 0 end)) filter (where not sellable or available < quantity), '[]'::jsonb),
         coalesce(sum(price * quantity), 0)
    into v_lines, v_issues, v_subtotal
    from l;

  if v_code <> '' then
    select * into c from public.coupons where code = v_code;
    if not found or not c.is_active or c.starts_at > now()
       or (c.ends_at is not null and c.ends_at <= now())
       or (c.usage_limit is not null and c.used_count >= c.usage_limit) then
      v_error := 'This code is not valid.';
    elsif v_subtotal < c.min_order_amount then
      v_error := 'Spend ₹' || trim(to_char(c.min_order_amount, 'FM999999990')) || ' or more to use this code.';
    elsif (select count(*) from public.coupon_usage u where u.coupon_id = c.id and u.user_id = p_user) >= c.per_user_limit then
      v_error := 'You have already used this code.';
    else
      -- Whole rupees, so the total the customer sees is exactly the amount charged.
      v_discount := round(case c.discount_type
        when 'percentage' then least(v_subtotal * c.discount_value / 100, coalesce(c.max_discount, v_subtotal))
        else least(c.discount_value, v_subtotal) end);
      v_applied := true;
    end if;
  end if;

  -- Prepaid (online) orders always ship free. Cash on Delivery orders pay one flat fee.
  -- Without a payment method (the cart and checkout quote) no fee is added; the checkout
  -- page adds cod_fee on screen when the customer picks Cash on Delivery.
  if v_subtotal > 0 and p_method = 'cod' then
    v_shipping := s.cod_fee;
  end if;

  return jsonb_build_object(
    'lines', v_lines, 'issues', v_issues,
    'subtotal', v_subtotal, 'discount', v_discount, 'shipping', v_shipping,
    'total', v_subtotal - v_discount + v_shipping,
    'coupon_id', case when v_applied then c.id end,
    'coupon_code', case when v_applied then c.code end,
    'coupon_error', v_error,
    'cod_fee', s.cod_fee,
    'cod_enabled', s.cod_enabled,
    'online_enabled', s.online_enabled);
end $$;

create or replace function public.place_order(
  p_address_id uuid,
  p_payment_method public.payment_method,
  p_coupon text default null,
  p_idempotency_key uuid default null,
  p_note text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid      uuid := auth.uid();
  s        public.store_settings%rowtype;
  a        public.addresses%rowtype;
  o        public.orders%rowtype;
  q        jsonb;
  line     jsonb;
  v        record;
  v_email  text;
  v_code   text := upper(trim(coalesce(p_coupon, '')));
  v_hold_until timestamptz;
begin
  if uid is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  select email into v_email from public.profiles where id = uid and is_active;
  if not found then
    raise exception 'This account cannot place orders' using errcode = '42501';
  end if;

  -- A double click or retry returns the order that already exists.
  if p_idempotency_key is not null then
    select * into o from public.orders where user_id = uid and idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total', o.grand_total, 'already_placed', true);
    end if;
  end if;

  select * into s from public.store_settings;
  if p_payment_method = 'razorpay' and not s.online_enabled then
    raise exception 'Online payment is not available right now' using errcode = '22023';
  end if;
  if p_payment_method = 'cod' and not s.cod_enabled then
    raise exception 'Cash on Delivery is not available right now' using errcode = '22023';
  end if;

  -- Cash orders hold stock without any payment, so one account cannot hold too much of it.
  if p_payment_method = 'cod' then
    if (select count(*) from public.orders
         where user_id = uid and payment_method = 'cod' and status in ('pending', 'confirmed', 'processing')) >= 3 then
      raise exception 'You already have 3 Cash on Delivery orders on the way. Please pay online, or wait for one to arrive.' using errcode = '22023';
    end if;
    if (select coalesce(sum(ci.quantity), 0) from public.carts c join public.cart_items ci on ci.cart_id = c.id where c.user_id = uid) > 5 then
      raise exception 'Cash on Delivery is available for up to 5 shirts per order. Please pay online for larger orders.' using errcode = '22023';
    end if;
  end if;

  -- Online orders also hold stock for 30 minutes before any payment, so cap how many an account
  -- may leave unpaid at once. Paid orders (awaiting confirmation) and expired holds do not count.
  if p_payment_method = 'razorpay' then
    if (select count(*) from public.orders o2
          join public.payments p2 on p2.order_id = o2.id
         where o2.user_id = uid and o2.payment_method = 'razorpay'
           and o2.status = 'pending' and p2.status = 'pending' and p2.expires_at > now()) >= 3 then
      raise exception 'You have 3 online orders waiting for payment. Please pay for one, or wait a few minutes, before starting another.' using errcode = '22023';
    end if;
  end if;

  select * into a from public.addresses where id = p_address_id and user_id = uid;
  if not found then
    raise exception 'Choose a delivery address' using errcode = '22023';
  end if;

  -- Lock in a fixed order so two shoppers buying the same shirt cannot deadlock.
  perform 1 from public.product_variants pv
   where pv.id in (select ci.variant_id from public.carts c join public.cart_items ci on ci.cart_id = c.id where c.user_id = uid)
   order by pv.id for update;
  if v_code <> '' then
    perform 1 from public.coupons where code = v_code for update;
  end if;

  q := private.price_cart(uid, v_code, p_payment_method);
  if jsonb_array_length(q -> 'lines') = 0 then
    raise exception 'Your cart is empty' using errcode = '22023';
  end if;
  if jsonb_array_length(q -> 'issues') > 0 then
    raise exception 'CART_CHANGED' using errcode = 'P0001', detail = (q -> 'issues')::text;
  end if;
  if v_code <> '' and (q ->> 'coupon_id') is null then
    raise exception 'COUPON_INVALID' using errcode = 'P0001', detail = coalesce(q ->> 'coupon_error', 'This code is not valid.');
  end if;

  if p_payment_method = 'razorpay' and (q ->> 'total')::numeric < 1 then
    raise exception 'This order is too small to pay online' using errcode = '22023';
  end if;

  insert into public.orders (
    user_id, status, payment_method, subtotal, discount_total, shipping_fee, tax_included, grand_total,
    coupon_id, coupon_code, shipping_address, customer_email, customer_note, idempotency_key)
  values (
    uid, 'pending', p_payment_method, (q ->> 'subtotal')::numeric, (q ->> 'discount')::numeric,
    (q ->> 'shipping')::numeric, 0, (q ->> 'total')::numeric,
    (q ->> 'coupon_id')::uuid, q ->> 'coupon_code',
    jsonb_build_object('full_name', a.full_name, 'phone', a.phone, 'line1', a.line1, 'line2', a.line2,
                       'landmark', a.landmark, 'city', a.city, 'state', a.state, 'pincode', a.pincode, 'country', a.country),
    v_email, nullif(left(trim(coalesce(p_note, '')), 500), ''), p_idempotency_key)
  returning * into o;

  -- Online orders hold their stock for 30 minutes while the customer pays.
  if p_payment_method = 'razorpay' then
    v_hold_until := now() + interval '30 minutes';
  end if;

  insert into public.payments (order_id, method, status, amount, expires_at)
  values (o.id, p_payment_method, 'pending', o.grand_total, v_hold_until);

  for line in select * from jsonb_array_elements(q -> 'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, sku, size, color_name, image_path, unit_price, quantity)
    values (o.id, (line ->> 'product_id')::uuid, (line ->> 'variant_id')::uuid, line ->> 'name', line ->> 'sku',
            line ->> 'size', line ->> 'color', line ->> 'image', (line ->> 'unit_price')::numeric, (line ->> 'quantity')::int);

    -- Hold the units for this order. They leave stock when the order ships.
    update public.product_variants
       set reserved_quantity = reserved_quantity + (line ->> 'quantity')::int
     where id = (line ->> 'variant_id')::uuid
    returning stock_quantity, reserved_quantity into v;

    insert into public.inventory_reservations (order_id, variant_id, quantity, status, expires_at)
    values (o.id, (line ->> 'variant_id')::uuid, (line ->> 'quantity')::int,
            case when v_hold_until is null then 'confirmed' else 'active' end::public.reservation_status, coalesce(v_hold_until, now()));

    insert into public.inventory_movements (variant_id, movement_type, quantity_change, reserved_change, stock_after, reserved_after, reason, order_id, created_by)
    values ((line ->> 'variant_id')::uuid, 'reservation', 0, (line ->> 'quantity')::int, v.stock_quantity, v.reserved_quantity,
            'Order ' || o.order_number, o.id, uid);
  end loop;

  if (q ->> 'coupon_id') is not null then
    insert into public.coupon_usage (coupon_id, user_id, order_id, discount_amount)
    values ((q ->> 'coupon_id')::uuid, uid, o.id, (q ->> 'discount')::numeric);
    update public.coupons set used_count = used_count + 1 where id = (q ->> 'coupon_id')::uuid;
  end if;

  delete from public.cart_items where cart_id in (select id from public.carts where user_id = uid);

  return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total', o.grand_total, 'already_placed', false);
end $$;

-- checkout_quote runs as the signed-in customer, so they need to run price_cart (as before).
revoke execute on function private.price_cart(uuid, text, public.payment_method) from public, anon;
grant execute on function private.price_cart(uuid, text, public.payment_method) to authenticated, service_role;
