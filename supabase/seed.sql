-- Sample data for LOCAL development only (`supabase db reset`).
-- It is not applied to the online project by `supabase db push`.

insert into public.brands (name, slug) values ('Meet at Ease', 'meet-at-ease') on conflict do nothing;
insert into public.categories (name, slug, sort_order) values
  ('Solid Linen', 'solid-linen', 1),
  ('Textured Linen', 'textured-linen', 2)
  on conflict do nothing;

insert into public.products (name, slug, subtitle, brand_id, category_id, status, is_featured, attributes)
select 'The Kora Shirt', 'kora-mandarin-linen-shirt', '60 Lea Pure Linen · Mandarin', b.id, c.id,
       'active', true, '{"collar": "Mandarin", "fit": "Regular", "fabric": "100% European flax linen"}'
from public.brands b, public.categories c
where b.slug = 'meet-at-ease' and c.slug = 'solid-linen';

insert into public.product_variants (product_id, sku, size, color_name, color_hex, price, stock_quantity)
select p.id, 'KORA-' || c.code || '-' || s.size, s.size, c.name, c.hex, 3499, 10
from public.products p
cross join (values ('FLX', 'Natural Flax', '#D8C9AA'), ('OLV', 'Olive', '#66704C')) c (code, name, hex)
cross join (values ('S'), ('M'), ('L'), ('XL'), ('XXL')) s (size)
where p.slug = 'kora-mandarin-linen-shirt';
