-- Carts, wishlists, coupons, orders, reservations and payments.

create type public.order_status as enum ('pending', 'confirmed', 'processing', 'shipped',
  'delivered', 'cancelled', 'return_requested', 'returned');
create type public.payment_method as enum ('razorpay', 'cod');
create type public.payment_status as enum ('pending', 'authorized', 'paid', 'failed',
  'cancelled', 'partially_refunded', 'refunded');
create type public.discount_type as enum ('percentage', 'fixed');

-- ---------------------------------------------------------------- carts
create table public.carts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- No price here on purpose: prices are always read from product_variants.
create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.carts (id) on delete cascade,
  variant_id  uuid not null references public.product_variants (id) on delete cascade,
  quantity    integer not null check (quantity between 1 and 20),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (cart_id, variant_id)
);
create index cart_items_variant_idx on public.cart_items (variant_id);

create table public.wishlists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.wishlist_items (
  id          uuid primary key default gen_random_uuid(),
  wishlist_id uuid not null references public.wishlists (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (wishlist_id, product_id)
);
create index wishlist_items_product_idx on public.wishlist_items (product_id);

-- ---------------------------------------------------------------- coupons
create table public.coupons (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
  description      text,
  discount_type    public.discount_type not null,
  discount_value   numeric(12, 2) not null check (discount_value > 0),
  min_order_amount numeric(12, 2) not null default 0 check (min_order_amount >= 0),
  max_discount     numeric(12, 2) check (max_discount > 0),
  starts_at        timestamptz not null default now(),
  ends_at          timestamptz,
  usage_limit      integer check (usage_limit > 0),
  per_user_limit   integer not null default 1 check (per_user_limit > 0),
  used_count       integer not null default 0 check (used_count >= 0),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value <= 100),
  check (ends_at is null or ends_at > starts_at),
  check (usage_limit is null or used_count <= usage_limit)
);

-- ---------------------------------------------------------------- orders
create sequence public.order_number_seq start 1001;

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     text not null unique
                     default 'MAE-' || lpad(nextval('public.order_number_seq')::text, 6, '0'),
  user_id          uuid references public.profiles (id) on delete set null,
  status           public.order_status not null default 'pending',
  payment_method   public.payment_method not null,
  currency         text not null default 'INR' check (currency = 'INR'),
  subtotal         numeric(12, 2) not null check (subtotal >= 0),
  discount_total   numeric(12, 2) not null default 0 check (discount_total >= 0),
  shipping_fee     numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  tax_included     numeric(12, 2) not null default 0 check (tax_included >= 0), -- already inside prices
  grand_total      numeric(12, 2) not null check (grand_total >= 0),
  coupon_id        uuid references public.coupons (id) on delete set null,
  coupon_code      text,
  shipping_address jsonb not null check (jsonb_typeof(shipping_address) = 'object'), -- snapshot
  customer_email   text,
  customer_note    text check (char_length(customer_note) <= 500),
  cancel_reason    text,
  idempotency_key  uuid,                    -- stops a double-click creating two orders
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, idempotency_key),
  check (discount_total <= subtotal),
  check (grand_total = subtotal - discount_total + shipping_fee)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_coupon_idx on public.orders (coupon_id);

-- Snapshot of what was bought, unaffected by later catalogue changes.
create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    uuid references public.products (id) on delete set null,
  variant_id    uuid references public.product_variants (id) on delete set null,
  product_name  text not null,
  sku           text not null,
  size          text not null,
  color_name    text not null,
  image_path    text,
  unit_price    numeric(12, 2) not null check (unit_price >= 0),
  quantity      integer not null check (quantity > 0),
  line_total    numeric(12, 2) generated always as (unit_price * quantity) stored,
  created_at    timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status   public.order_status not null,
  note        text,
  changed_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index order_history_order_idx on public.order_status_history (order_id, created_at);
create index order_history_changed_by_idx on public.order_status_history (changed_by);

create function private.check_order_transition()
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
  return new;
end $$;

create function private.log_order_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, to_status, changed_by)
    values (new.id, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
    values (new.id, old.status, new.status,
            case when new.status = 'cancelled' then new.cancel_reason end, auth.uid());
  end if;
  return new;
end $$;

create trigger orders_check_transition before update of status on public.orders
  for each row execute function private.check_order_transition();
create trigger orders_log_status after insert or update of status on public.orders
  for each row execute function private.log_order_status();

create table public.coupon_usage (
  id              uuid primary key default gen_random_uuid(),
  coupon_id       uuid not null references public.coupons (id) on delete restrict,
  user_id         uuid references public.profiles (id) on delete set null,
  order_id        uuid not null unique references public.orders (id) on delete cascade,
  discount_amount numeric(12, 2) not null check (discount_amount >= 0),
  created_at      timestamptz not null default now()
);
create index coupon_usage_coupon_user_idx on public.coupon_usage (coupon_id, user_id);
create index coupon_usage_user_idx on public.coupon_usage (user_id);

-- ---------------------------------------------------------------- reservations
create table public.inventory_reservations (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  variant_id  uuid not null references public.product_variants (id) on delete restrict,
  quantity    integer not null check (quantity > 0),
  status      public.reservation_status not null default 'active',
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (order_id, variant_id)
);
create index reservations_variant_idx on public.inventory_reservations (variant_id);
create index reservations_expiry_idx on public.inventory_reservations (expires_at) where status = 'active';

alter table public.inventory_movements
  add constraint inventory_movements_order_fk
  foreign key (order_id) references public.orders (id) on delete set null;

-- ---------------------------------------------------------------- payments
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders (id) on delete restrict,
  method              public.payment_method not null,
  status              public.payment_status not null default 'pending',
  amount              numeric(12, 2) not null check (amount >= 0),
  refunded_amount     numeric(12, 2) not null default 0 check (refunded_amount >= 0),
  currency            text not null default 'INR' check (currency = 'INR'),
  razorpay_order_id   text unique,
  razorpay_payment_id text unique,
  failure_reason      text,
  paid_at             timestamptz,          -- for COD: when the cash was actually collected
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (refunded_amount <= amount),
  check (status <> 'paid' or paid_at is not null)
);
create index payments_order_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status, created_at desc);
-- At most one successful payment per order.
create unique index payments_one_paid_idx on public.payments (order_id) where status = 'paid';

create table public.payment_webhook_events (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null default 'razorpay',
  event_id     text not null,
  event_type   text not null,
  payload      jsonb not null,
  processed_at timestamptz,
  error        text,
  created_at   timestamptz not null default now(),
  unique (provider, event_id)               -- makes webhook processing idempotent
);
create index webhook_unprocessed_idx on public.payment_webhook_events (created_at) where processed_at is null;

create trigger carts_updated_at before update on public.carts
  for each row execute function private.set_updated_at();
create trigger cart_items_updated_at before update on public.cart_items
  for each row execute function private.set_updated_at();
create trigger wishlists_updated_at before update on public.wishlists
  for each row execute function private.set_updated_at();
create trigger coupons_updated_at before update on public.coupons
  for each row execute function private.set_updated_at();
create trigger orders_updated_at before update on public.orders
  for each row execute function private.set_updated_at();
create trigger reservations_updated_at before update on public.inventory_reservations
  for each row execute function private.set_updated_at();
create trigger payments_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- security
alter table public.carts                  enable row level security;
alter table public.cart_items             enable row level security;
alter table public.wishlists              enable row level security;
alter table public.wishlist_items         enable row level security;
alter table public.coupons                enable row level security;
alter table public.coupon_usage           enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.inventory_reservations enable row level security;
alter table public.payments               enable row level security;
alter table public.payment_webhook_events enable row level security;

revoke all on public.carts, public.cart_items, public.wishlists, public.wishlist_items,
  public.coupons, public.coupon_usage, public.orders, public.order_items,
  public.order_status_history, public.inventory_reservations, public.payments,
  public.payment_webhook_events from anon, authenticated;
revoke all on sequence public.order_number_seq from anon, authenticated;

grant select, insert, delete on public.carts, public.wishlists to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;
grant select, insert, update, delete on public.coupons to authenticated;

-- Orders, items, payments and stock are written only by server-side code.
grant select on public.coupon_usage, public.orders, public.order_items,
  public.order_status_history, public.inventory_reservations, public.payments,
  public.payment_webhook_events to authenticated;
grant update (status, cancel_reason) on public.orders to authenticated;

create policy "carts: own" on public.carts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "cart items: own" on public.cart_items for all to authenticated
  using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = (select auth.uid())));

create policy "wishlists: own" on public.wishlists for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "wishlist items: own" on public.wishlist_items for all to authenticated
  using (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())))
  with check (exists (select 1 from public.wishlists w where w.id = wishlist_id and w.user_id = (select auth.uid())));

-- Customers cannot list coupons; checkout will validate a typed code server-side.
create policy "coupons: staff read" on public.coupons for select to authenticated
  using ((select private.is_staff()));
create policy "coupons: admin insert" on public.coupons for insert to authenticated
  with check ((select private.is_admin()));
create policy "coupons: admin update" on public.coupons for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "coupons: admin delete" on public.coupons for delete to authenticated
  using ((select private.is_admin()));

create policy "coupon usage: own or staff" on public.coupon_usage for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "orders: own or staff read" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "orders: staff update" on public.orders for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy "order items: own or staff" on public.order_items for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())));
create policy "order history: own or staff" on public.order_status_history for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())));
create policy "payments: own or staff" on public.payments for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())));

create policy "reservations: staff read" on public.inventory_reservations for select to authenticated
  using ((select private.is_staff()));
create policy "webhooks: admin read" on public.payment_webhook_events for select to authenticated
  using ((select private.is_admin()));
