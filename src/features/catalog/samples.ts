import { SIZES, products as demo } from '../../data/products.js';
import type { StoreProduct, Variant } from './types';

/** Demo catalogue, shown only until the first real product is published. */
export const sampleProducts: StoreProduct[] = demo.map((p) => {
  const stock = p.stock as Record<string, Record<string, number>>;
  const variants: Record<string, Record<string, Variant>> = {};
  for (const color of p.colors) {
    variants[color] = Object.fromEntries(
      SIZES.map((size) => [size, {
        id: `sample-${p.id}-${color}-${size}`, sku: '', price: p.price, compareAt: null, available: stock[color]?.[size] ?? 0,
      }]),
    );
  }
  const solid = p.category === 'solid';
  return {
    id: p.id, slug: p.slug, name: p.name, subtitle: p.subtitle, description: '',
    price: p.price, compareAt: null,
    category: p.category, categoryName: solid ? 'Solid Linen' : 'Textured Linen',
    brand: null, brandName: null,
    collar: p.collar, fit: p.fit,
    attributes: {
      fabric: '100% pure European flax linen',
      lea: p.subtitle.includes('55') ? '55 Lea' : '60 Lea',
      gsm: p.pattern ? '165' : '145',
      buttons: 'Natural mother-of-pearl shell',
      finish: 'Pre-shrunk, enzyme bio-washed',
      collar: p.collar, fit: p.fit,
    },
    colors: p.colors, sizes: [...SIZES], stock, variants, photos: [],
    rating: p.rating, reviews: p.reviews, added: p.added, isNew: p.added >= 7, featured: false,
    pattern: p.pattern,
  };
});
