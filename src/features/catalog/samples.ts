import { LAUNCH_ATTRIBUTES, LAUNCH_CATEGORY, LAUNCH_PRICE, LAUNCH_SIZES, MATERIAL, launchCollection } from '../../data/launchCollection.js';
import { registerColor } from './options';
import type { StoreProduct, Variant } from './types';

/**
 * Preview catalogue, shown only until the first real product is published: the 11 launch
 * shirts with the same web addresses, text and search keywords as the database copies.
 */
export const sampleProducts: StoreProduct[] = launchCollection.map((p) => {
  const color = registerColor(p.colorName, p.hex);
  const variants: Record<string, Variant> = Object.fromEntries(
    LAUNCH_SIZES.map((size) => [size, { id: `sample-${p.id}-${size}`, sku: `${p.skuPrefix}-${size}`, price: LAUNCH_PRICE, compareAt: null, available: 10 }]),
  );
  return {
    id: p.id, slug: p.slug, name: p.name, subtitle: MATERIAL,
    description: p.description, stylePairing: p.stylePairing, keywords: p.keywords,
    seoTitle: p.seoTitle, seoDescription: p.seoDescription,
    price: LAUNCH_PRICE, compareAt: null,
    category: LAUNCH_CATEGORY.slug, categoryName: LAUNCH_CATEGORY.name,
    brand: 'meet-at-ease', brandName: 'MEET AT EASE',
    collar: null, fit: null,
    attributes: { ...LAUNCH_ATTRIBUTES },
    colors: [color], sizes: [...LAUNCH_SIZES],
    stock: { [color]: Object.fromEntries(LAUNCH_SIZES.map((s) => [s, 10])) },
    variants: { [color]: variants },
    photos: [],
    rating: 0, reviews: 0, added: 100 - p.id, isNew: true, featured: p.id <= 4,
    pattern: null,
  };
});
