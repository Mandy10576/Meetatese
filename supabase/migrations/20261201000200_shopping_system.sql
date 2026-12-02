-- Phase 4: store settings, server-side pricing, checkout and stock reservation.

-- ---------------------------------------------------------------- settings
create table public.store_settings (
  id                      boolean primary key default true check (id),   -- exactly one row
  free_shipping_threshold numeric(12, 2) not null default 2999 check (free_shipping_threshold >= 0),
  shipping_fee            numeric(12, 2) not null default 99 check (shipping_fee >= 0),
  cod_enabled             boolean not null default true,
  updated_at              timestamptz not null default now()
);
insert into public.store_settings default values;

create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function private.set_updated_at();

alter table public.store_settings enable row level security;
revoke all on public.store_settings from anon, authenticated;
grant select on public.store_settings to anon, authenticated;
grant update (free_shipping_threshold, shipping_fee, cod_enabled) on public.store_settings to authenticated;

create policy "settings: public read" on public.store_settings for select to anon, authenticated using (true);
create policy "settings: admin update" on public.store_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------- pricing
-- One place decides every price, discount and shipping charge.
-- It reads the cart saved for the user; prices never come from the browser.
create function private.price_cart(p_user uuid, p_coupon text)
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
    'cod_enabled', s.cod_enabled);
end $$;

-- What the checkout page shows before the customer commits.
create function public.checkout_quote(p_coupon text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;
  return private.price_cart(auth.uid(), p_coupon);
end $$;

-- ---------------------------------------------------------------- placing an order
create function public.place_order(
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
  if p_payment_method <> 'cod' then
    raise exception 'That payment method is not available yet' using errcode = '22023';
  end if;
  if not s.cod_enabled then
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

  insert into public.payments (order_id, method, status, amount)
  values (o.id, p_payment_method, 'pending', o.grand_total);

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
    values (o.id, (line ->> 'variant_id')::uuid, (line ->> 'quantity')::int, 'confirmed', now());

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

-- ---------------------------------------------------------------- stock follows the order
-- Shipped: reserved units become a sale. Cancelled: reserved units go back on sale.
create function private.apply_order_inventory()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v record;
begin
  if new.status = 'shipped' and old.status is distinct from 'shipped' then
    for r in select * from public.inventory_reservations
              where order_id = new.id and status = 'confirmed' order by variant_id loop
      update public.product_variants
         set stock_quantity = stock_quantity - r.quantity, reserved_quantity = reserved_quantity - r.quantity
       where id = r.variant_id
      returning stock_quantity, reserved_quantity into v;
      insert into public.inventory_movements (variant_id, movement_type, quantity_change, reserved_change, stock_after, reserved_after, reason, order_id, created_by)
      values (r.variant_id, 'sale', -r.quantity, -r.quantity, v.stock_quantity, v.reserved_quantity, 'Order ' || new.order_number || ' shipped', new.id, auth.uid());
      update public.inventory_reservations set status = 'fulfilled' where id = r.id;
    end loop;

  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    for r in select * from public.inventory_reservations
              where order_id = new.id and status in ('active', 'confirmed') order by variant_id loop
      update public.product_variants
         set reserved_quantity = reserved_quantity - r.quantity
       where id = r.variant_id
      returning stock_quantity, reserved_quantity into v;
      insert into public.inventory_movements (variant_id, movement_type, quantity_change, reserved_change, stock_after, reserved_after, reason, order_id, created_by)
      values (r.variant_id, 'release', 0, -r.quantity, v.stock_quantity, v.reserved_quantity, 'Order ' || new.order_number || ' cancelled', new.id, auth.uid());
      update public.inventory_reservations set status = 'released' where id = r.id;
    end loop;
    update public.payments set status = 'cancelled' where order_id = new.id and status = 'pending';
    -- A cancelled order frees the coupon for another try.
    delete from public.coupon_usage where order_id = new.id;
    if new.coupon_id is not null then
      update public.coupons set used_count = greatest(used_count - 1, 0) where id = new.coupon_id;
    end if;
  end if;
  return new;
end $$;

create trigger orders_apply_inventory after update of status on public.orders
  for each row execute function private.apply_order_inventory();

-- Cash is marked as collected only after the courier has it.
create function public.mark_cod_collected(p_order_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  update public.payments p
     set status = 'paid', paid_at = now()
   where p.order_id = p_order_id and p.method = 'cod' and p.status = 'pending'
     and exists (select 1 from public.orders o where o.id = p_order_id and o.status in ('shipped', 'delivered'));
  if not found then
    raise exception 'Cash can be marked as collected once the order has shipped' using errcode = '23514';
  end if;
end $$;

-- ---------------------------------------------------------------- permissions
revoke execute on function public.checkout_quote(text) from public, anon;
revoke execute on function public.place_order(uuid, public.payment_method, text, uuid, text) from public, anon;
revoke execute on function public.mark_cod_collected(uuid) from public, anon;
grant execute on function public.checkout_quote(text) to authenticated, service_role;
grant execute on function public.place_order(uuid, public.payment_method, text, uuid, text) to authenticated, service_role;
grant execute on function public.mark_cod_collected(uuid) to authenticated, service_role;
