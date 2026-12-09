-- SEO and search fields for products, and the 11 launch shirts (one product per colour).
-- The shirts are added as drafts with a placeholder price and no stock: set the price,
-- add stock and photos in the admin, then make each one Active.

alter table public.products
  add column seo_title       text check (char_length(seo_title) <= 120),
  add column seo_description text check (char_length(seo_description) <= 320),
  add column image_alt       text check (char_length(image_alt) <= 200),
  add column style_pairing   text check (char_length(style_pairing) <= 500),
  add column search_keywords text[] not null default '{}'
    check (cardinality(search_keywords) <= 30);

comment on column public.products.seo_title is 'HTML <title> for the product page. Empty: built from the name.';
comment on column public.products.seo_description is 'Meta description for search results.';
comment on column public.products.image_alt is 'Alt text for product photos that have none of their own.';
comment on column public.products.style_pairing is 'Styling suggestion shown under the description.';
comment on column public.products.search_keywords is 'Synonyms the shop search matches, such as "sage" or "onion pink".';

insert into public.brands (name, slug) values ('MEET AT EASE', 'meet-at-ease')
  on conflict do nothing;
insert into public.categories (name, slug, description, sort_order) values
  ('Pure Linen Shirts', 'pure-linen-shirts', '100% pure European flax linen shirts for men.', 0)
  on conflict do nothing;

-- Olive Green Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Olive Green Pure Linen Shirt', 'olive-green-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Grounded, earthy, and effortlessly versatile, our Olive Green Pure Linen Shirt brings a warm, khaki-brown undertone that feels right at home from sunlit mornings to quiet evening gatherings. Woven from 100% pure European flax, this breathable olive shirt softens with every wash—offering an easygoing, relaxed drape without ever feeling heavy.',
  'Pairs effortlessly with off-white linen trousers, beige chinos, or washed blue denim.',
  array['olive green linen shirt', 'olive brown linen shirt', 'warm khaki linen shirt', 'earthy green pure linen shirt']::text[],
  'Olive Green Pure Linen Shirt for Men | Olive Brown – MEET AT EASE',
  'Olive Green Pure Linen Shirt for men in an earthy olive brown. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Olive Green olive brown 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-OLIVEG-' || s.size, s.size, 'Olive Green', '#5C5039', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'olive-green-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Terracotta Rust Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Terracotta Rust Pure Linen Shirt', 'terracotta-rust-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Rich, sunbaked, and full of character, our Terracotta Rust Pure Linen Shirt captures the warmth of natural earth and late-afternoon light. Crafted from 100% pure European flax, this burnt brick-red linen shirt makes an understated statement while keeping you cool, airy, and comfortable all day long.',
  'Looks sharp alongside cream trousers, raw denim, or warm sand shorts.',
  array['rust linen shirt', 'terracotta linen shirt', 'burnt orange linen shirt', 'brick red pure linen shirt']::text[],
  'Terracotta Rust Pure Linen Shirt for Men | Brick Red – MEET AT EASE',
  'Terracotta Rust Pure Linen Shirt for men in a sunbaked burnt orange. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Terracotta Rust brick red 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-TERRAC-' || s.size, s.size, 'Terracotta Rust', '#A8423A', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'terracotta-rust-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Mist Blue Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Mist Blue Pure Linen Shirt', 'mist-blue-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Calm, breezy, and effortlessly refreshing, our Mist Blue Pure Linen Shirt blends soft powder blue and cool ice-blue undertones into an everyday staple. Made from 100% pure European flax, it delivers a crisp yet relaxed feel that carries you seamlessly from workday focus to coastal weekend ease.',
  'Easy to style with tailored navy trousers, crisp white chinos, or light grey linen pants.',
  array['powder blue linen shirt', 'ice blue linen shirt', 'light blue pure linen shirt', 'sky blue linen shirt']::text[],
  'Mist Blue Pure Linen Shirt for Men | Powder Blue – MEET AT EASE',
  'Mist Blue Pure Linen Shirt for men in a soft powder blue. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Mist Blue powder blue 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-MISTBL-' || s.size, s.size, 'Mist Blue', '#A3AFC0', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'mist-blue-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Midnight Black Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Midnight Black Pure Linen Shirt', 'midnight-black-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Sharp, timeless, and unexpectedly breathable, our Midnight Black Pure Linen Shirt reimagines classic jet-black shirting for warm weather. Spun from 100% pure European flax, the natural weave gives the deep black shade a subtle organic texture—giving you a clean, elevated look that stays cool even under the sun.',
  'Wear it buttoned up with charcoal trousers for evening dinners, or layered open over a white tee with relaxed-fit jeans.',
  array['black pure linen shirt', 'jet black linen shirt', 'charcoal black linen shirt', 'mens black linen shirt']::text[],
  'Midnight Black Pure Linen Shirt for Men | Jet Black – MEET AT EASE',
  'Midnight Black Pure Linen Shirt for men in a deep jet black. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Midnight Black jet black 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-MIDNIG-' || s.size, s.size, 'Midnight Black', '#15181C', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'midnight-black-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Cloud White Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Cloud White Pure Linen Shirt', 'cloud-white-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Clean, weightless, and endlessly adaptable, our Cloud White Pure Linen Shirt carries the soft, natural purity of unbleached off-white and ivory flax. Crafted from 100% pure European linen, it offers a breathable, skin-friendly drape that feels like a second skin—an essential companion for effortless dressing year-round.',
  'Pairs with literally everything—from olive chinos and dark denim to tailored beige trousers.',
  array['white pure linen shirt', 'off white linen shirt', 'ivory linen shirt', 'natural white linen shirt']::text[],
  'Cloud White Pure Linen Shirt for Men | Off White – MEET AT EASE',
  'Cloud White Pure Linen Shirt for men in a natural off-white ivory. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Cloud White off white 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-CLOUDW-' || s.size, s.size, 'Cloud White', '#F1EEE8', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'cloud-white-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Blush Pink Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Blush Pink Pure Linen Shirt', 'blush-pink-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Subtle, refined, and quietly confident, our Blush Pink Pure Linen Shirt introduces a soft pastel rose undertone that flatters every skin tone. Woven from 100% pure European flax, this light pink linen shirt brings a gentle, relaxed warmth to daytime outings, brunches, and warm-weather celebrations.',
  'Complements stone-grey trousers, crisp white linen pants, or classic indigo jeans.',
  array['light pink linen shirt', 'pastel pink linen shirt', 'blush pink pure linen shirt', 'rose pink linen shirt']::text[],
  'Blush Pink Pure Linen Shirt for Men | Light Pink – MEET AT EASE',
  'Blush Pink Pure Linen Shirt for men in a soft pastel light pink. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Blush Pink light pink 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-BLUSHP-' || s.size, s.size, 'Blush Pink', '#E3D3CF', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'blush-pink-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Misty Pista Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Misty Pista Pure Linen Shirt', 'misty-pista-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Soothing, fresh, and rooted in nature, our Misty Pista Pure Linen Shirt strikes the ideal balance between muted sage green and soft pastel pista. Crafted from 100% pure European flax, its airy weave and calm green hue bring a cool, unhurried energy to warm summer afternoons.',
  'Pairs beautifully with ecru trousers, light beige chinos, or relaxed white denim.',
  array['sage green linen shirt', 'pista green linen shirt', 'pastel green linen shirt', 'mint green pure linen shirt']::text[],
  'Misty Pista Pure Linen Shirt for Men | Sage Green – MEET AT EASE',
  'Misty Pista Pure Linen Shirt for men in a muted sage and pista green. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Misty Pista sage green 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-MISTYP-' || s.size, s.size, 'Misty Pista', '#97A897', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'misty-pista-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Warm Taupe Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Warm Taupe Pure Linen Shirt', 'warm-taupe-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Understated, modern, and deeply versatile, our Warm Taupe Pure Linen Shirt blends earthy mushroom-grey and warm stone-brown tones for a quiet-luxury aesthetic. Made from 100% pure European flax, it offers a rich natural texture that transitions effortlessly from smart-casual meetings to relaxed travel days.',
  'Looks refined with dark brown trousers, black denim, or off-white linen pants.',
  array['taupe linen shirt', 'mushroom grey linen shirt', 'grey brown linen shirt', 'stone grey pure linen shirt']::text[],
  'Warm Taupe Pure Linen Shirt for Men | Mushroom Grey – MEET AT EASE',
  'Warm Taupe Pure Linen Shirt for men in an earthy mushroom grey taupe. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Warm Taupe mushroom grey 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-WARMTA-' || s.size, s.size, 'Warm Taupe', '#94867E', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'warm-taupe-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Ocean Navy Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Ocean Navy Pure Linen Shirt', 'ocean-navy-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Deep, composed, and reliably classic, our Ocean Navy Pure Linen Shirt offers a rich dark-blue hue softened by the natural slub texture of 100% pure European flax. Designed for breathable comfort from desk to dinner, this navy blue linen shirt holds its presence without feeling stiff or formal.',
  'Pair with beige chinos, white trousers, or grey tailored pants for a clean, timeless silhouette.',
  array['navy blue pure linen shirt', 'dark blue linen shirt', 'midnight navy linen shirt', 'indigo blue linen shirt']::text[],
  'Ocean Navy Pure Linen Shirt for Men | Navy Blue – MEET AT EASE',
  'Ocean Navy Pure Linen Shirt for men in a rich classic navy blue. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Ocean Navy navy blue 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-OCEANN-' || s.size, s.size, 'Ocean Navy', '#18223A', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'ocean-navy-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Dusty Mauve Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Dusty Mauve Pure Linen Shirt', 'dusty-mauve-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Distinctive, artistic, and softly muted, our Dusty Mauve Pure Linen Shirt weaves together subtle onion-pink and dusty lavender-grey undertones. Crafted from 100% pure European flax, this unique earthy pastel stands apart from ordinary shirting while maintaining an easy, laid-back feel.',
  'Pairs naturally with charcoal grey trousers, off-white linen pants, or faded blue denim.',
  array['mauve linen shirt', 'onion pink linen shirt', 'dusty pink linen shirt', 'lavender grey pure linen shirt']::text[],
  'Dusty Mauve Pure Linen Shirt for Men | Onion Pink – MEET AT EASE',
  'Dusty Mauve Pure Linen Shirt for men in a soft onion pink mauve. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Dusty Mauve onion pink 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-DUSTYM-' || s.size, s.size, 'Dusty Mauve', '#A28EA4', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'dusty-mauve-pure-linen-shirt-men'
on conflict (sku) do nothing;

-- Pale Yellow Pure Linen Shirt
insert into public.products (name, slug, subtitle, description, style_pairing, search_keywords,
  seo_title, seo_description, image_alt, attributes, status, brand_id, category_id)
select 'Pale Yellow Pure Linen Shirt', 'pale-yellow-pure-linen-shirt-men', '100% Pure European Flax Linen',
  'Warm, sun-washed, and quietly uplifting, our Pale Yellow Pure Linen Shirt sits between soft butter-cream and natural ecru beige. Spun from 100% pure European flax, its gentle golden-ivory warmth brings effortless brightness to sunny mornings, holidays, and casual weekend plans.',
  'Looks effortless with olive green trousers, light wash denim, or classic navy chinos.',
  array['ecru linen shirt', 'beige cream linen shirt', 'pastel yellow linen shirt', 'butter cream pure linen shirt']::text[],
  'Pale Yellow Pure Linen Shirt for Men | Ecru Beige – MEET AT EASE',
  'Pale Yellow Pure Linen Shirt for men in a gentle ecru butter yellow. 100% pure European flax linen, plastic-free craftsmanship and bio-enzyme washed softness.',
  'Men wearing Pale Yellow ecru beige 100% pure European linen shirt by MEET AT EASE',
  '{"fabric":"100% pure European flax linen","buttons":"Natural shell buttons, plastic-free","finish":"Pre-shrunk, bio-enzyme washed"}'::jsonb, 'draft',
  (select id from public.brands where slug = 'meet-at-ease'),
  (select id from public.categories where slug = 'pure-linen-shirts')
on conflict (slug) do nothing;
insert into public.product_variants (product_id, sku, size, color_name, color_hex, price)
select p.id, 'MAE-PALEYE-' || s.size, s.size, 'Pale Yellow', '#EBDDB6', 3499
from public.products p cross join unnest(array['S', 'M', 'L', 'XL', 'XXL']::text[]) as s (size)
where p.slug = 'pale-yellow-pure-linen-shirt-men'
on conflict (sku) do nothing;
