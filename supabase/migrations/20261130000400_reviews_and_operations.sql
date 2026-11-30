-- Reviews, shipments and notifications.

create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.shipment_status as enum ('pending', 'pickup_scheduled', 'in_transit',
  'out_for_delivery', 'delivered', 'failed', 'returned_to_origin', 'cancelled');

create table public.reviews (
  id                   uuid primary key default gen_random_uuid(),
  product_id           uuid not null references public.products (id) on delete cascade,
  user_id              uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reviewer_name        text not null check (char_length(reviewer_name) between 1 and 80),
  rating               smallint not null check (rating between 1 and 5),
  title                text check (char_length(title) <= 120),
  body                 text check (char_length(body) <= 2000),
  size_purchased       text check (char_length(size_purchased) <= 20),
  height_cm            smallint check (height_cm between 100 and 250),
  weight_kg            smallint check (weight_kg between 30 and 250),
  is_verified_purchase boolean not null default false,
  status               public.review_status not null default 'pending',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_idx on public.reviews (product_id, status, created_at desc);
create index reviews_user_idx on public.reviews (user_id);

-- Customers cannot approve their own review or claim a verified purchase.
create function private.guard_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_staff() then
    new.status := 'pending';
  end if;
  new.is_verified_purchase := exists (
    select 1 from public.orders o
    join public.order_items i on i.order_id = o.id
    where o.user_id = new.user_id and i.product_id = new.product_id and o.status = 'delivered'
  );
  return new;
end $$;

create trigger reviews_guard before insert or update on public.reviews
  for each row execute function private.guard_review();
create trigger reviews_updated_at before update on public.reviews
  for each row execute function private.set_updated_at();

create table public.shipments (
  id                     uuid primary key default gen_random_uuid(),
  order_id               uuid not null references public.orders (id) on delete cascade,
  provider               text not null default 'shiprocket',
  provider_order_id      text,
  provider_shipment_id   text unique,
  awb_code               text unique,
  courier_name           text,
  tracking_url           text,
  status                 public.shipment_status not null default 'pending',
  estimated_delivery_date date,
  shipped_at             timestamptz,
  delivered_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index shipments_order_idx on public.shipments (order_id);
create trigger shipments_updated_at before update on public.shipments
  for each row execute function private.set_updated_at();

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Tell staff once, at the moment available stock crosses the low-stock threshold.
create function private.notify_low_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.stock_quantity - new.reserved_quantity) <= new.low_stock_threshold
     and (old.stock_quantity - old.reserved_quantity) > old.low_stock_threshold then
    insert into public.notifications (user_id, type, title, body, data)
    select distinct r.user_id, 'low_stock', 'Low stock: ' || new.sku,
           (new.stock_quantity - new.reserved_quantity) || ' left',
           jsonb_build_object('variant_id', new.id, 'product_id', new.product_id)
    from public.user_roles r where r.role in ('staff', 'admin');
  end if;
  return new;
end $$;

create trigger variants_low_stock after update of stock_quantity, reserved_quantity
  on public.product_variants for each row execute function private.notify_low_stock();

-- ---------------------------------------------------------------- security
alter table public.reviews       enable row level security;
alter table public.shipments     enable row level security;
alter table public.notifications enable row level security;

revoke all on public.reviews, public.shipments, public.notifications from anon, authenticated;

-- Visitors never see the reviewer's account id.
grant select (id, product_id, reviewer_name, rating, title, body, size_purchased, height_cm,
  weight_kg, is_verified_purchase, status, created_at) on public.reviews to anon;
grant select, delete on public.reviews to authenticated;
grant insert (product_id, user_id, reviewer_name, rating, title, body, size_purchased,
  height_cm, weight_kg) on public.reviews to authenticated;
grant update (reviewer_name, rating, title, body, size_purchased, height_cm, weight_kg, status)
  on public.reviews to authenticated;

grant select, insert, update on public.shipments to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "reviews: public read approved" on public.reviews for select to anon
  using (status = 'approved');
create policy "reviews: signed-in read" on public.reviews for select to authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or (select private.is_staff()));
create policy "reviews: insert own" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "reviews: update own or staff" on public.reviews for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()))
  with check (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "reviews: delete own or staff" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "shipments: own or staff read" on public.shipments for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())));
create policy "shipments: staff insert" on public.shipments for insert to authenticated
  with check ((select private.is_staff()));
create policy "shipments: staff update" on public.shipments for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
