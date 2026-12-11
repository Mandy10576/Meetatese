-- Phase 5: online payments through Razorpay.
--
-- How an online order moves:
--   place_order('razorpay')  order pending, payment pending, stock held for 30 minutes
--   paid                     payment paid, stock held until shipped; staff then confirm it like any new order
--   not paid in time         order cancelled, stock and coupon released, items put back in the customer's cart
--   paid too late            payment recorded, order stays cancelled, the money is refunded automatically
--
-- Only the Edge Functions (service role) can record a payment. The browser never can.

alter table public.store_settings add column online_enabled boolean not null default false;
grant update (online_enabled) on public.store_settings to authenticated;

alter table public.payments add column expires_at timestamptz;   -- online only: pay before this time
create index payments_unpaid_idx on public.payments (expires_at) where status = 'pending' and method = 'razorpay';

-- ---------------------------------------------------------------- pricing and placing an order
-- Same as before, plus the online payment option.
create or replace function private.price_cart(p_user uuid, p_coupon text)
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
      v_discount := case c.discount_type
        when 'percentage' then least(round(v_subtotal * c.discount_value / 100, 2), coalesce(c.max_discount, v_subtotal))
        else least(c.discount_value, v_subtotal) end;
      v_applied := true;
    end if;
  end if;

  if v_subtotal > 0 and v_subtotal - v_discount < s.free_shipping_threshold then
    v_shipping := s.shipping_fee;
  end if;

  return jsonb_build_object(
    'lines', v_lines, 'issues', v_issues,
    'subtotal', v_subtotal, 'discount', v_discount, 'shipping', v_shipping,
    'total', v_subtotal - v_discount + v_shipping,
    'coupon_id', case when v_applied then c.id end,
    'coupon_code', case when v_applied then c.code end,
    'coupon_error', v_error,
    'free_shipping_threshold', s.free_shipping_threshold,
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

  q := private.price_cart(uid, v_code);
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

-- ---------------------------------------------------------------- unpaid online orders cannot go out
create or replace function private.check_order_transition()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status and not (
       (old.status = 'pending'          and new.status in ('confirmed', 'cancelled'))
    or (old.status = 'confirmed'        and new.status in ('processing', 'cancelled'))
    or (old.status = 'processing'       and new.status in ('shipped', 'cancelled'))
    or (old.status = 'shipped'          and new.status in ('delivered', 'returned'))
    or (old.status = 'delivered'        and new.status = 'return_requested')
    or (old.status = 'return_requested' and new.status in ('returned', 'delivered'))
  ) then
    raise exception 'Order cannot move from % to %', old.status, new.status using errcode = '23514';
  end if;
  if old.status = 'pending' and new.status = 'confirmed' and new.payment_method = 'razorpay'
     and not exists (select 1 from public.payments p where p.order_id = new.id and p.status = 'paid') then
    raise exception 'This order has not been paid yet' using errcode = '23514';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- giving up on an unpaid order
-- The caller holds the order row. Cancelling releases the stock and the coupon (orders_apply_inventory).
create function private.release_unpaid_order(p_order public.orders, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cart uuid;
begin
  update public.orders set status = 'cancelled', cancel_reason = p_reason where id = p_order.id;
  if p_order.user_id is null then return; end if;

  insert into public.carts (user_id) values (p_order.user_id)
  on conflict (user_id) do update set updated_at = now()
  returning id into v_cart;
  insert into public.cart_items (cart_id, variant_id, quantity)
  select v_cart, i.variant_id, least(i.quantity, 20) from public.order_items i
   where i.order_id = p_order.id and i.variant_id is not null
  on conflict (cart_id, variant_id) do update
    set quantity = greatest(public.cart_items.quantity, excluded.quantity);
end $$;

create function private.expire_unpaid_orders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  n integer := 0;
begin
  for o in
    select ord.* from public.orders ord
      join public.payments p on p.order_id = ord.id
     where ord.status = 'pending' and p.method = 'razorpay' and p.status = 'pending' and p.expires_at < now()
     order by ord.id
       for update of ord skip locked
  loop
    -- Look again now that the row is ours: a payment may have landed a moment ago.
    if exists (select 1 from public.payments p where p.order_id = o.id and p.status = 'pending') then
      perform private.release_unpaid_order(o, 'Payment was not completed in time');
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('expire-unpaid-orders', '*/5 * * * *', 'select private.expire_unpaid_orders()');

-- ---------------------------------------------------------------- called by the Edge Functions only
-- Everything needed to open Razorpay for one of this customer's orders.
create function public.razorpay_order_details(p_user uuid, p_order_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'order_number', o.order_number, 'order_status', o.status, 'payment_status', p.status,
    'amount_paise', round(p.amount * 100)::bigint, 'razorpay_order_id', p.razorpay_order_id,
    'seconds_left', greatest(floor(extract(epoch from p.expires_at - now())), 0)::int)
    from public.orders o join public.payments p on p.order_id = o.id
   where o.id = p_order_id and o.user_id = p_user and p.method = 'razorpay'
$$;

-- The first Razorpay order wins, so two open tabs always pay the same one.
create function public.attach_razorpay_order(p_order_id uuid, p_razorpay_order_id text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_id text;
begin
  update public.payments set razorpay_order_id = coalesce(razorpay_order_id, p_razorpay_order_id)
   where order_id = p_order_id and method = 'razorpay'
  returning razorpay_order_id into v_id;
  return v_id;
end $$;

-- Records money Razorpay has captured. Safe to call any number of times for the same payment.
-- Returns: paid | already_paid | refund (caller must send the money back) | unknown_order | amount_mismatch
create function public.record_razorpay_payment(p_razorpay_order_id text, p_payment_id text, p_amount_paise bigint, p_currency text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  p public.payments%rowtype;
  late constant text := 'Paid after the order was cancelled';
begin
  -- Lock the order before the payment, in the same order as every other path.
  select ord.* into o from public.orders ord
    join public.payments pay on pay.order_id = ord.id
   where pay.razorpay_order_id = p_razorpay_order_id
     for update of ord;
  if not found then return 'unknown_order'; end if;
  select * into p from public.payments where razorpay_order_id = p_razorpay_order_id for update;

  if p.razorpay_payment_id = p_payment_id then
    return case when p.status = 'paid' and p.failure_reason = late then 'refund' else 'already_paid' end;
  elsif p.razorpay_payment_id is not null then
    return 'refund';                                    -- a second payment for the same order
  end if;
  if p_currency <> 'INR' or p_amount_paise <> round(p.amount * 100)::bigint then
    return 'amount_mismatch';
  end if;

  update public.payments
     set status = 'paid', paid_at = now(), razorpay_payment_id = p_payment_id,
         failure_reason = case when o.status = 'cancelled' then late end
   where id = p.id;
  if o.status = 'cancelled' then return 'refund'; end if;

  update public.inventory_reservations set status = 'confirmed' where order_id = o.id and status = 'active';
  return 'paid';
end $$;

-- A failed attempt is only noted: the customer may try again until the hold ends.
create function public.record_razorpay_failure(p_razorpay_order_id text, p_reason text)
returns void language sql security definer set search_path = '' as $$
  update public.payments set failure_reason = left(p_reason, 300)
   where razorpay_order_id = p_razorpay_order_id and status = 'pending'
$$;

-- p_refunded_paise is the total refunded so far, so repeated calls do not add up.
create function public.record_razorpay_refund(p_payment_id text, p_refunded_paise bigint)
returns void language sql security definer set search_path = '' as $$
  update public.payments
     set refunded_amount = least(greatest(refunded_amount, p_refunded_paise / 100.0), amount),
         status = case when greatest(refunded_amount, p_refunded_paise / 100.0) >= amount
                       then 'refunded' else 'partially_refunded' end::public.payment_status
   where razorpay_payment_id = p_payment_id and status in ('paid', 'partially_refunded', 'refunded') and p_refunded_paise > 0
$$;

-- The customer gives up on paying. False when there is nothing unpaid to cancel.
create function public.cancel_unpaid_order(p_user uuid, p_order_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders
   where id = p_order_id and user_id = p_user and status = 'pending' and payment_method = 'razorpay' for update;
  if not found or not exists (select 1 from public.payments p where p.order_id = o.id and p.status = 'pending') then
    return false;
  end if;
  perform private.release_unpaid_order(o, 'Cancelled before payment');
  return true;
end $$;

-- True when this webhook message still needs handling.
create function public.begin_webhook_event(p_event_id text, p_event_type text, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_done timestamptz;
begin
  insert into public.payment_webhook_events (event_id, event_type, payload)
  values (p_event_id, p_event_type, p_payload)
  on conflict (provider, event_id) do update set event_type = excluded.event_type
  returning processed_at into v_done;
  return v_done is null;
end $$;

create function public.finish_webhook_event(p_event_id text, p_error text default null)
returns void language sql security definer set search_path = '' as $$
  update public.payment_webhook_events
     set error = left(p_error, 500), processed_at = case when p_error is null then now() end
   where provider = 'razorpay' and event_id = p_event_id
$$;

-- ---------------------------------------------------------------- permissions
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.razorpay_order_details(uuid, uuid)',
    'public.attach_razorpay_order(uuid, text)',
    'public.record_razorpay_payment(text, text, bigint, text)',
    'public.record_razorpay_failure(text, text)',
    'public.record_razorpay_refund(text, bigint)',
    'public.cancel_unpaid_order(uuid, uuid)',
    'public.begin_webhook_event(text, text, jsonb)',
    'public.finish_webhook_event(text, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke execute on function private.release_unpaid_order(public.orders, text) from public, anon, authenticated;
revoke execute on function private.expire_unpaid_orders() from public, anon, authenticated;
