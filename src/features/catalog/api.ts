import { supabase } from '../../lib/supabase/client';
import { registerColor, sortSizes } from './options';
import type { StoreProduct, Variant } from './types';

export const IMAGE_BUCKET = 'product-images';

export const imageUrl = (path: string) => supabase?.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl ?? '';

const NEW_FOR_DAYS = 30;

const toStrings = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== ''),
  );
};

/** All live products. Filtering happens in the browser, which suits a catalogue of a few hundred items. */
export async function fetchCatalog(): Promise<StoreProduct[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select(`id, slug, name, subtitle, description, style_pairing, search_keywords, seo_title, seo_description, image_alt, attributes, is_featured, published_at,
      category:categories(name, slug),
      brand:brands(name, slug),
      product_variants(id, sku, size, color_name, color_hex, price, compare_at_price, stock_quantity, reserved_quantity, is_active, created_at),
      product_images(storage_path, color_name, alt_text, sort_order, is_primary)`)
    // Staff can also read drafts, so the shop always asks for live products only.
    .eq('status', 'active')
    .order('published_at', { ascending: false });
  if (error) throw error;

  const products: StoreProduct[] = [];
  for (const row of data) {
    // Oldest first, so colours keep the order they were added in however often a variant is edited.
    const active = row.product_variants.filter((v) => v.is_active).sort((x, y) => x.created_at.localeCompare(y.created_at) || x.sku.localeCompare(y.sku));
    if (active.length === 0) continue; // nothing to sell yet

    const variants: Record<string, Record<string, Variant>> = {};
    const stock: Record<string, Record<string, number>> = {};
    for (const v of active) {
      const color = registerColor(v.color_name, v.color_hex);
      const available = Math.max(0, v.stock_quantity - v.reserved_quantity);
      (variants[color] ??= {})[v.size] = {
        id: v.id, sku: v.sku, price: Number(v.price),
        compareAt: v.compare_at_price === null ? null : Number(v.compare_at_price), available,
      };
      (stock[color] ??= {})[v.size] = available;
    }
    const cheapest = active.reduce((a, b) => (Number(b.price) < Number(a.price) ? b : a));
    const attributes = toStrings(row.attributes);
    const published = row.published_at ? Date.parse(row.published_at) : 0;

    products.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      subtitle: row.subtitle ?? '',
      description: row.description ?? '',
      stylePairing: row.style_pairing ?? '',
      keywords: row.search_keywords ?? [],
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
      price: Number(cheapest.price),
      compareAt: cheapest.compare_at_price === null ? null : Number(cheapest.compare_at_price),
      category: row.category?.slug ?? null,
      categoryName: row.category?.name ?? null,
      brand: row.brand?.slug ?? null,
      brandName: row.brand?.name ?? null,
      collar: attributes.collar ?? null,
      fit: attributes.fit ?? null,
      attributes,
      colors: Object.keys(variants),
      sizes: sortSizes(active.map((v) => v.size)),
      stock,
      variants,
      photos: [...row.product_images]
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
        .map((i) => ({
          url: imageUrl(i.storage_path),
          color: i.color_name ? registerColor(i.color_name, null) : null,
          alt: i.alt_text || row.image_alt || row.name,
        })),
      rating: 0,
      reviews: 0,
      added: published,
      isNew: Date.now() - published < NEW_FOR_DAYS * 86_400_000,
      featured: row.is_featured,
      pattern: null,
    });
  }
  return products;
}
