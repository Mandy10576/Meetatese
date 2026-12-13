-- Order emails. The database decides when an email is due and queues it in the same
-- transaction as the change, so an email can never be lost or sent twice. The Edge
-- Function `send-emails` sends the queue through Resend.
--
-- Wake-up: every queued email pings the function straight away (pg_net). A cron job
-- retries anything still waiting each minute. Both need two Vault secrets:
--   email_worker_url    -> https://<project>.supabase.co/functions/v1/send-emails
--   email_worker_secret -> same value as the function secret EMAIL_WORKER_SECRET
-- Without them emails simply wait in the queue.

create extension if not exists pg_net with schema extensions;

create table public.email_outbox (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('order_placed', 'order_shipped', 'order_delivered',
                    'order_cancelled', 'refund_processed', 'shop_new_order')),
  order_id        uuid not null references public.orders (id) on delete cascade,
  recipient       text,                          -- null for emails to the shop
  dedupe_key      text not null unique,          -- one email per event, however often it fires
  data            jsonb not null default '{}'::jsonb,
  status          text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts        integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at      timestamptz,
  sent_at         timestamptz,
  provider_id     text,
  last_error      text,
  created_at      timestamptz not null default now(),
  check (recipient is not null or kind = 'shop_new_order')
);
create index email_outbox_due_idx on public.email_outbox (next_attempt_at) where status in ('pending', 'sending');
create index email_outbox_order_idx on public.email_outbox (order_id, created_at);

alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;
-- Staff see which emails went out for an order. Only the database writes here.
grant select (id, kind, order_id, recipient, status, attempts, sent_at, last_error, created_at)
  on public.email_outbox to authenticated;
create policy "Staff read order emails" on public.email_outbox for select to authenticated
  using (private.is_staff());

-- ---------------------------------------------------------------- queueing
create function private.queue_email(p_kind text, p_order uuid, p_to text, p_key text, p_data jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.email_outbox (kind, order_id, recipient, dedupe_key, data)
  select p_kind, p_order, nullif(trim(p_to), ''), p_key, coalesce(p_data, '{}'::jsonb)
   where p_kind = 'shop_new_order' or nullif(trim(p_to), '') is not null
  on conflict (dedupe_key) do nothing
$$;

create function private.order_recipient(p_order public.orders)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p_order.customer_email), ''),
                  (select email from public.profiles where id = p_order.user_id))
$$;

-- "Thank you for your order" to the customer and "New order" to the shop.
create function private.queue_order_placed(p_order public.orders)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.queue_email('order_placed', p_order.id, private.order_recipient(p_order), 'order_placed:' || p_order.id);
  perform private.queue_email('shop_new_order', p_order.id, null, 'shop_new_order:' || p_order.id);
end $$;

-- Cash on Delivery orders are placed the moment they are created.
create function private.email_on_order_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payment_method = 'cod' then
    perform private.queue_order_placed(new);
  end if;
  return new;
end $$;

create trigger orders_email_created after insert on public.orders
  for each row execute function private.email_on_order_created();

-- Online orders count as placed only once the money has arrived on time.
create function private.email_on_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
begin
  select * into o from public.orders where id = new.order_id;

  if new.method = 'razorpay' and new.status = 'paid' and old.status is distinct from 'paid'
     and new.failure_reason is null and o.status <> 'cancelled' then
    perform private.queue_order_placed(o);
  end if;

  if new.refunded_amount > old.refunded_amount then
    perform private.queue_email('refund_processed', o.id, private.order_recipient(o),
      'refund_processed:' || new.id || ':' || new.refunded_amount,
      jsonb_build_object('amount', new.refunded_amount - old.refunded_amount,
                         'total_refunded', new.refunded_amount,
                         'late_payment', new.failure_reason is not null));
  end if;
  return new;
end $$;

create trigger payments_email after update of status, refunded_amount on public.payments
  for each row execute function private.email_on_payment();

create function private.email_on_order_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status in ('shipped', 'delivered') then
    perform private.queue_email('order_' || new.status, new.id, private.order_recipient(new),
      'order_' || new.status || ':' || new.id);
  elsif new.status = 'cancelled' and (
        new.payment_method = 'cod'
     or exists (select 1 from public.payments p
                 where p.order_id = new.id and p.failure_reason is null
                   and p.status in ('paid', 'partially_refunded', 'refunded'))) then
    -- Unpaid online orders that lapse were never placed, so they get no email.
    perform private.queue_email('order_cancelled', new.id, private.order_recipient(new),
      'order_cancelled:' || new.id);
  end if;
  return new;
end $$;

create trigger orders_email_status after update of status on public.orders
  for each row execute function private.email_on_order_status();

-- ---------------------------------------------------------------- waking the sender
create function private.kick_email_worker()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url    text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'email_worker_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'email_worker_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-worker-secret', v_secret),
    timeout_milliseconds := 30000);
end $$;

create function private.kick_after_queue()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.kick_email_worker();
  return null;
end $$;

-- The request leaves only after the transaction commits, so the email is there to read.
create trigger email_outbox_kick after insert on public.email_outbox
  for each statement execute function private.kick_after_queue();

create function private.retry_due_emails()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.email_outbox
              where (status = 'pending' and next_attempt_at <= now())
                 or (status = 'sending' and claimed_at < now() - interval '10 minutes')) then
    perform private.kick_email_worker();
  end if;
end $$;

select cron.schedule('send-due-emails', '* * * * *', 'select private.retry_due_emails()');

-- ---------------------------------------------------------------- called by send-emails only
-- Everything an email shows about one order.
create function private.email_order_json(p_order uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.order_number, 'status', o.status, 'method', o.payment_method,
    'placed_at', o.created_at, 'email', private.order_recipient(o),
    'subtotal', o.subtotal, 'discount', o.discount_total, 'coupon', o.coupon_code,
    'shipping', o.shipping_fee, 'total', o.grand_total, 'address', o.shipping_address,
    'note', o.customer_note, 'cancel_reason', o.cancel_reason,
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                 'name', i.product_name, 'size', i.size, 'color', i.color_name,
                 'quantity', i.quantity, 'unit_price', i.unit_price, 'line_total', i.line_total)
                 order by i.created_at, i.product_name)
               from public.order_items i where i.order_id = o.id), '[]'::jsonb),
    'payment', (select jsonb_build_object('status', p.status, 'amount', p.amount,
                  'refunded', p.refunded_amount, 'payment_id', p.razorpay_payment_id)
                  from public.payments p where p.order_id = o.id
                 order by (p.status in ('paid', 'partially_refunded', 'refunded')) desc, p.created_at desc limit 1),
    'shipment', (select jsonb_build_object('courier', s.courier_name, 'awb', s.awb_code,
                   'tracking_url', s.tracking_url, 'eta', s.estimated_delivery_date)
                   from public.shipments s where s.order_id = o.id order by s.created_at desc limit 1))
    from public.orders o where o.id = p_order
$$;

-- Takes a batch of due emails. A batch stuck in "sending" for 10 minutes is taken again;
-- the sender passes the email id to Resend as an idempotency key, so it is not sent twice.
create function public.claim_emails(p_limit integer default 10)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  with picked as (
    select id from public.email_outbox
     where (status = 'pending' and next_attempt_at <= now())
        or (status = 'sending' and claimed_at < now() - interval '10 minutes')
     order by created_at
     limit greatest(least(coalesce(p_limit, 10), 50), 1)
       for update skip locked
  ), claimed as (
    update public.email_outbox e
       set status = 'sending', attempts = e.attempts + 1, claimed_at = now()
      from picked where e.id = picked.id
    returning e.id
  )
  select coalesce(array_agg(id), '{}') into v_ids from claimed;

  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', e.id, 'kind', e.kind, 'to', e.recipient, 'data', e.data,
            'order', private.email_order_json(e.order_id)) order by e.created_at), '[]'::jsonb)
            from public.email_outbox e where e.id = any(v_ids));
end $$;

-- Records how sending went. Failures are retried after 1, 5, 15, 60 and 180 minutes,
-- then given up. A permanent failure (such as a bad address) is given up at once.
create function public.finish_email(p_id uuid, p_provider_id text default null,
                                    p_error text default null, p_permanent boolean default false)
returns void language sql security definer set search_path = '' as $$
  update public.email_outbox
     set status = case when p_error is null then 'sent'
                       when p_permanent or attempts >= 6 then 'failed'
                       else 'pending' end,
         sent_at = case when p_error is null then now() end,
         provider_id = coalesce(p_provider_id, provider_id),
         last_error = left(p_error, 500),
         claimed_at = null,
         next_attempt_at = now() + case least(attempts, 5)
                                     when 1 then interval '1 minute' when 2 then interval '5 minutes'
                                     when 3 then interval '15 minutes' when 4 then interval '60 minutes'
                                     else interval '180 minutes' end
   where id = p_id and status = 'sending'
$$;

-- ---------------------------------------------------------------- permissions
revoke execute on function public.claim_emails(integer) from public, anon, authenticated;
revoke execute on function public.finish_email(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.claim_emails(integer) to service_role;
grant execute on function public.finish_email(uuid, text, text, boolean) to service_role;

do $$
declare
  f text;
begin
  foreach f in array array[
    'private.queue_email(text, uuid, text, text, jsonb)',
    'private.order_recipient(public.orders)',
    'private.queue_order_placed(public.orders)',
    'private.kick_email_worker()',
    'private.retry_due_emails()',
    'private.email_order_json(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
