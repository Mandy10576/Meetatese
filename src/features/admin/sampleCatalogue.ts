import { COLORS as DEMO_COLORS, SIZES, products as demo } from '../../data/products.js';

const COLORS: Record<string, { name: string; hex: string }> = DEMO_COLORS;
import { supabase } from '../../lib/supabase/client';
import { FriendlyError } from './api';

/** Sample products are told apart from real ones by this web-address prefix. */
export const SAMPLE_PREFIX = 'sample-';

const CATEGORIES = [
  { slug: 'solid-linen', name: 'Solid Linen', description: 'Plain, undyed and garment-dyed pure linen shirts.', sort_order: 1 },
  { slug: 'textured-linen', name: 'Textured Linen', description: 'Herringbone and striped linen weaves.', sort_order: 2 },
];

const db = () => {
  if (!supabase) throw new FriendlyError('Supabase is not configured.');
  return supabase;
};

const fail = (message: string): never => { throw new FriendlyError(message); };

/** Opening stock, in batches so the page is not left waiting on 150 requests one by one. */
async function inParallel<T>(items: T[], size: number, job: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(job));
}

/** Adds the eight demo shirts as live products, with sizes, colours, prices and stock. */
export async function loadSampleProducts() {
  const client = db();

  const existing = await client.from('categories').select('id, slug').in('slug', CATEGORIES.map((c) => c.slug));
  if (existing.error) fail('Could not read categories.');
  const missing = CATEGORIES.filter((c) => !existing.data?.some((e) => e.slug === c.slug));
  if (missing.length) {
    const made = await client.from('categories').insert(missing);
    if (made.error) fail('Could not create the sample categories.');
  }
  const categories = await client.from('categories').select('id, slug').in('slug', CATEGORIES.map((c) => c.slug));
  if (categories.error || !categories.data?.length) fail('Could not read categories.');
  const categoryId = (slug: string) => categories.data!.find((c) => c.slug === slug)?.id;

  const stockJobs: { variantId: string; quantity: number }[] = [];

  for (const p of demo) {
    const slug = SAMPLE_PREFIX + p.slug;
    const found = await client.from('products').select('id').eq('slug', slug).maybeSingle();
    if (found.data) continue; // already loaded

    const premium = p.subtitle.includes('55');
    const created = await client.from('products').insert({
      slug,
      name: p.name,
      subtitle: p.subtitle,
      description: `${p.name} is cut from pure linen with a ${p.fit.toLowerCase()} fit and a ${p.collar.toLowerCase()} collar. Sample product for preview.`,
      category_id: categoryId(p.category === 'solid' ? 'solid-linen' : 'textured-linen') ?? null,
      status: 'active',
      is_featured: p.id <= 4,
      attributes: {
        fabric: '100% pure European flax linen',
        lea: premium ? '55 Lea' : '60 Lea',
        gsm: p.pattern ? '165' : '145',
        collar: p.collar,
        fit: p.fit,
        buttons: 'Natural mother-of-pearl shell',
        finish: 'Pre-shrunk, enzyme bio-washed',
      },
    }).select('id').single();
    if (created.error) fail(`Could not add ${p.name}.`);

    const prefix = p.name.replace(/^The\s+/i, '').split(' ')[0].toUpperCase();
    const rows = p.colors.flatMap((color: string) => SIZES.map((size: string) => ({
      product_id: created.data!.id,
      sku: `DEMO-${prefix}-${color.slice(0, 4).toUpperCase()}-${size}`,
      size,
      color_name: COLORS[color].name,
      color_hex: COLORS[color].hex,
      price: p.price,
    })));
    const variants = await client.from('product_variants').insert(rows).select('id, sku');
    if (variants.error) fail(`Could not add sizes for ${p.name}.`);

    for (const v of variants.data!) {
      const [, , colorKey, size] = v.sku.split('-');
      const key = p.colors.find((c: string) => c.slice(0, 4).toUpperCase() === colorKey);
      const quantity = key ? (p.stock as Record<string, Record<string, number>>)[key]?.[size] ?? 0 : 0;
      // A healthy amount everywhere, with one low-stock size so the dashboard has something to show.
      const lowOnPurpose = p.id === 1 && key === 'flax' && size === 'S';
      stockJobs.push({ variantId: v.id, quantity: lowOnPurpose ? 2 : Math.max(0, quantity) + 10 });
    }
  }

  await inParallel(stockJobs, 10, async ({ variantId, quantity }) => {
    const { error } = await client.rpc('adjust_inventory', {
      p_variant_id: variantId, p_quantity_change: quantity, p_reason: 'Sample stock', p_type: 'purchase',
    });
    if (error) fail('The products were added, but some sample stock was not recorded.');
  });
}

/** Deletes every sample product. Real products are never touched. */
export async function removeSampleProducts() {
  const { error } = await db().rpc('remove_sample_products');
  if (error) {
    throw new FriendlyError(error.code === '23503'
      ? 'A sample product is part of an order, so it cannot be deleted. Set it to Draft instead.'
      : 'Could not remove the sample products. Only administrators can do this.');
  }
}
