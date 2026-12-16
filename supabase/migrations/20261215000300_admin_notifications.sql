-- Notifications for the staff area: new orders, failed payments, refunds, cancellations and reviews.
-- Each staff member gets their own copy, so each person marks their own as read.
-- Low stock already notifies staff (20261130000400); its row now also carries the product name.

-- Tell every staff member, except p_skip (the person who caused it, when they are staff).
create function private.notify_staff(p_type text, p_title text, p_body text, p_data jsonb, p_skip uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, data)
  select distinct r.user_id, p_type, p_title, p_body, coalesce(p_data, '{}'::jsonb)
    from public.user_roles r
   where r.role in ('staff', 'admin')
     and r.user_id is distinct from p_skip
$$;

create function private.order_notice_data(p_order public.orders, p_extra jsonb default '{}')
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('order_id', p_order.id, 'order_number', p_order.order_number,
                            'amount', p_order.grand_total,
                            'customer', coalesce(nullif(trim(p_order.shipping_address ->> 'full_name'), ''), 'Customer'))
         || coalesce(p_extra, '{}'::jsonb)
$$;

-- ---------------------------------------------------------------- new orders
-- Cash on Delivery orders are placed the moment they are created.
create function private.notify_on_order_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payment_method = 'cod' then
    perform private.notify_staff('new_order', 'New order ' || new.order_number,
      'Cash on Delivery', private.order_notice_data(new));
  end if;
  return new;
end $$;

create trigger orders_notify_created after insert on public.orders
  for each row execute function private.notify_on_order_created();

-- Online orders: paid on time, a failed attempt, or money sent back.
create function private.notify_on_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
begin
  if new.method <> 'razorpay' then
    return new;
  end if;
  select * into o from public.orders where id = new.order_id;

  if new.status = 'paid' and old.status is distinct from 'paid'
     and new.failure_reason is null and o.status <> 'cancelled' then
    perform private.notify_staff('new_order', 'New order ' || o.order_number,
      'Paid online', private.order_notice_data(o));
  end if;

  -- Only the first failure: the customer may try again until the hold ends.
  if new.status = 'pending' and new.failure_reason is not null and old.failure_reason is null then
    perform private.notify_staff('payment_failed', 'Payment failed: ' || o.order_number,
      left(new.failure_reason, 160), private.order_notice_data(o));
  end if;

  if new.refunded_amount > old.refunded_amount then
    perform private.notify_staff('refund',
      case when new.refunded_amount >= new.amount then 'Refunded: ' else 'Part refund: ' end || o.order_number,
      case when new.failure_reason is not null
           then 'Paid after the order lapsed, so the money was sent back automatically'
           else 'The money is on its way back to the customer' end,
      private.order_notice_data(o, jsonb_build_object('amount', new.refunded_amount - old.refunded_amount)));
  end if;
  return new;
end $$;

create trigger payments_notify after update of status, refunded_amount, failure_reason on public.payments
  for each row execute function private.notify_on_payment();

-- ---------------------------------------------------------------- cancellations
-- Only orders that were really placed. Unpaid online orders that lapse are not news.
create function private.notify_on_order_cancelled()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_paid boolean;
begin
  if new.status is not distinct from old.status or new.status <> 'cancelled' then
    return new;
  end if;
  select exists (select 1 from public.payments p
                  where p.order_id = new.id and p.failure_reason is null
                    and p.status in ('paid', 'partially_refunded')) into v_paid;
  if new.payment_method = 'cod' or v_paid then
    perform private.notify_staff('order_cancelled', 'Order cancelled: ' || new.order_number,
      case when v_paid then 'Paid online. Refund the customer in Razorpay.' else 'Cash on Delivery' end,
      private.order_notice_data(new, jsonb_build_object('refund_due', v_paid)),
      (select auth.uid()));
  end if;
  return new;
end $$;

create trigger orders_notify_cancelled after update of status on public.orders
  for each row execute function private.notify_on_order_cancelled();

-- ---------------------------------------------------------------- reviews
create function private.notify_on_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' then
    perform private.notify_staff('review', 'New review to approve',
      new.rating || '★ · ' || coalesce((select name from public.products where id = new.product_id), 'A product'),
      jsonb_build_object('review_id', new.id, 'product_id', new.product_id));
  end if;
  return new;
end $$;

create trigger reviews_notify after insert on public.reviews
  for each row execute function private.notify_on_review();

-- ---------------------------------------------------------------- low stock
-- Same rule as before, with the product name so the message reads clearly.
create or replace function private.notify_low_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.stock_quantity - new.reserved_quantity) <= new.low_stock_threshold
     and (old.stock_quantity - old.reserved_quantity) > old.low_stock_threshold then
    perform private.notify_staff('low_stock',
      'Low stock: ' || coalesce((select name from public.products where id = new.product_id), new.sku),
      concat_ws(' · ', new.color_name, new.size, greatest(new.stock_quantity - new.reserved_quantity, 0) || ' left'),
      jsonb_build_object('variant_id', new.id, 'product_id', new.product_id));
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- permissions
revoke execute on function private.notify_staff(text, text, text, jsonb, uuid) from public, anon, authenticated;
revoke execute on function private.order_notice_data(public.orders, jsonb) from public, anon, authenticated;
revoke execute on function private.notify_on_order_created() from public, anon, authenticated;
revoke execute on function private.notify_on_payment() from public, anon, authenticated;
revoke execute on function private.notify_on_order_cancelled() from public, anon, authenticated;
revoke execute on function private.notify_on_review() from public, anon, authenticated;
