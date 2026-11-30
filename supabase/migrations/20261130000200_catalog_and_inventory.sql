-- Product catalogue, variants, images and the inventory audit trail.

create type public.product_status as enum ('draft', 'active', 'archived');
create type public.movement_type as enum
  ('purchase', 'adjustment', 'reservation', 'release', 'sale', 'return', 'damage');
create type public.reservation_status as enum ('active', 'confirmed', 'released', 'expired');

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories (id) on delete set null,
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_path  text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index categories_parent_idx on public.categories (parent_id);

create table public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (char_length(name) between 1 and 80),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  logo_path   text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references public.categories (id) on delete restrict,
  brand_id     uuid references public.brands (id) on delete restrict,
  name         text not null check (char_length(name) between 1 and 160),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  subtitle     text check (char_length(subtitle) <= 200),
  description  text,
  -- Flexible details such as fabric, fit, collar, GSM, care.
  attributes   jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  size_guide   jsonb,
  status       public.product_status not null default 'draft',
  is_featured  boolean not null default false,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_brand_idx on public.products (brand_id);
create index products_status_idx on public.products (status, published_at desc);
create index products_featured_idx on public.products (is_featured) where is_featured;
create index products_attributes_idx on public.products using gin (attributes);
create index products_name_search_idx on public.products using gin (name extensions.gin_trgm_ops);

create function private.set_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger products_published_at before insert or update on public.products
  for each row execute function private.set_published_at();

create table public.product_variants (
  id                  uuid primary key default gen_random_uuid(),
  product_id          uuid not null references public.products (id) on delete cascade,
  sku                 text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9_-]{2,63}$'),
  size                text not null check (char_length(size) between 1 and 20),
  color_name          text not null check (char_length(color_name) between 1 and 60),
  color_hex           text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  price               numeric(12, 2) not null check (price >= 0),          -- INR, tax inclusive
  compare_at_price    numeric(12, 2) check (compare_at_price >= price),    -- shows a discount
  stock_quantity      integer not null default 0 check (stock_quantity >= 0),
  reserved_quantity   integer not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold integer not null default 3 check (low_stock_threshold >= 0),
  weight_grams        integer check (weight_grams > 0),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (product_id, size, color_name),
  constraint variants_reserved_within_stock check (reserved_quantity <= stock_quantity)
);
create index variants_product_idx on public.product_variants (product_id);
create index variants_filter_idx on public.product_variants (size, color_name, price);

create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  variant_id   uuid references public.product_variants (id) on delete set null,
  color_name   text,                       -- lets one image serve every size of a colour
  storage_path text not null unique,       -- path inside the product-images bucket
  alt_text     text check (char_length(alt_text) <= 200),
  sort_order   integer not null default 0,
  is_primary   boolean not null default false,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create index product_images_variant_idx on public.product_images (variant_id);
create unique index product_images_one_primary_idx on public.product_images (product_id) where is_primary;

-- Append-only audit trail. Reservations are linked to orders in the next migration.
create table public.inventory_movements (
  id                    uuid primary key default gen_random_uuid(),
  variant_id            uuid not null references public.product_variants (id) on delete restrict,
  movement_type         public.movement_type not null,
  quantity_change       integer not null default 0,   -- change to stock_quantity
  reserved_change       integer not null default 0,   -- change to reserved_quantity
  stock_after           integer not null check (stock_after >= 0),
  reserved_after        integer not null check (reserved_after >= 0),
  reason                text,
  order_id              uuid,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  check (quantity_change <> 0 or reserved_change <> 0)
);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_order_idx on public.inventory_movements (order_id);
create index inventory_movements_created_by_idx on public.inventory_movements (created_by);

-- The only way for staff to change stock: locked, checked and recorded.
create function public.adjust_inventory(
  p_variant_id uuid,
  p_quantity_change integer,
  p_reason text,
  p_type public.movement_type default 'adjustment'
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v public.product_variants%rowtype;
begin
  if not private.is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_quantity_change is null or p_quantity_change = 0 then
    raise exception 'Quantity change must not be zero' using errcode = '22023';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'A reason is required' using errcode = '22023';
  end if;
  if p_type not in ('purchase', 'adjustment', 'return', 'damage') then
    raise exception 'Movement type % cannot be recorded manually', p_type using errcode = '22023';
  end if;

  select * into v from public.product_variants where id = p_variant_id for update;
  if not found then
    raise exception 'Variant not found' using errcode = 'P0002';
  end if;
  if v.stock_quantity + p_quantity_change < v.reserved_quantity then
    raise exception 'Insufficient stock: % in stock, % reserved', v.stock_quantity, v.reserved_quantity
      using errcode = '23514';
  end if;

  update public.product_variants
     set stock_quantity = stock_quantity + p_quantity_change
   where id = p_variant_id;

  insert into public.inventory_movements
    (variant_id, movement_type, quantity_change, stock_after, reserved_after, reason, created_by)
  values
    (p_variant_id, p_type, p_quantity_change, v.stock_quantity + p_quantity_change,
     v.reserved_quantity, trim(p_reason), auth.uid());

  return v.stock_quantity + p_quantity_change;
end $$;

revoke execute on function public.adjust_inventory(uuid, integer, text, public.movement_type) from public, anon;
grant execute on function public.adjust_inventory(uuid, integer, text, public.movement_type) to authenticated, service_role;

create trigger categories_updated_at before update on public.categories
  for each row execute function private.set_updated_at();
create trigger brands_updated_at before update on public.brands
  for each row execute function private.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();
create trigger variants_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- security
alter table public.categories          enable row level security;
alter table public.brands              enable row level security;
alter table public.products            enable row level security;
alter table public.product_variants    enable row level security;
alter table public.product_images      enable row level security;
alter table public.inventory_movements enable row level security;

revoke all on public.categories, public.brands, public.products, public.product_variants,
  public.product_images, public.inventory_movements from anon, authenticated;

grant select on public.categories, public.brands, public.products, public.product_variants,
  public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.brands, public.products,
  public.product_images to authenticated;

-- Stock columns are deliberately missing: use adjust_inventory().
grant insert (id, product_id, sku, size, color_name, color_hex, price, compare_at_price,
  low_stock_threshold, weight_grams, is_active) on public.product_variants to authenticated;
grant update (sku, size, color_name, color_hex, price, compare_at_price,
  low_stock_threshold, weight_grams, is_active) on public.product_variants to authenticated;
grant delete on public.product_variants to authenticated;

grant select on public.inventory_movements to authenticated;

-- categories & brands
create policy "categories: public read" on public.categories for select to anon using (is_active);
create policy "categories: signed-in read" on public.categories for select to authenticated
  using (is_active or (select private.is_staff()));
create policy "categories: staff insert" on public.categories for insert to authenticated
  with check ((select private.is_staff()));
create policy "categories: staff update" on public.categories for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "categories: admin delete" on public.categories for delete to authenticated
  using ((select private.is_admin()));

create policy "brands: public read" on public.brands for select to anon using (is_active);
create policy "brands: signed-in read" on public.brands for select to authenticated
  using (is_active or (select private.is_staff()));
create policy "brands: staff insert" on public.brands for insert to authenticated
  with check ((select private.is_staff()));
create policy "brands: staff update" on public.brands for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "brands: admin delete" on public.brands for delete to authenticated
  using ((select private.is_admin()));

-- products
create policy "products: public read" on public.products for select to anon
  using (status = 'active');
create policy "products: signed-in read" on public.products for select to authenticated
  using (status = 'active' or (select private.is_staff()));
create policy "products: staff insert" on public.products for insert to authenticated
  with check ((select private.is_staff()));
create policy "products: staff update" on public.products for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "products: admin delete" on public.products for delete to authenticated
  using ((select private.is_admin()));

-- variants: visible only when the variant and its product are live
create policy "variants: public read" on public.product_variants for select to anon
  using (is_active and exists (select 1 from public.products p
    where p.id = product_id and p.status = 'active'));
create policy "variants: signed-in read" on public.product_variants for select to authenticated
  using ((select private.is_staff()) or (is_active and exists (select 1 from public.products p
    where p.id = product_id and p.status = 'active')));
create policy "variants: staff insert" on public.product_variants for insert to authenticated
  with check ((select private.is_staff()));
create policy "variants: staff update" on public.product_variants for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "variants: admin delete" on public.product_variants for delete to authenticated
  using ((select private.is_admin()));

-- images
create policy "images: public read" on public.product_images for select to anon
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'active'));
create policy "images: signed-in read" on public.product_images for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.products p
    where p.id = product_id and p.status = 'active'));
create policy "images: staff insert" on public.product_images for insert to authenticated
  with check ((select private.is_staff()));
create policy "images: staff update" on public.product_images for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "images: staff delete" on public.product_images for delete to authenticated
  using ((select private.is_staff()));

create policy "movements: staff read" on public.inventory_movements for select to authenticated
  using ((select private.is_staff()));
