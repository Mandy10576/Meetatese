import { COLORS } from './options';
import type { StoreProduct } from './types';

const words = (text: string) => text.toLowerCase().replace(/[-–—/]/g, ' ').split(/\s+/).filter(Boolean);
const haystack = (parts: (string | null | undefined)[]) => ` ${parts.filter(Boolean).join(' ').toLowerCase().replace(/[-–—/]/g, ' ')} `;

/**
 * How well a product matches what was typed: 0 no match, 1 found in the description,
 * 2 found in the name, colour or search keywords (shown first). Every word typed must appear.
 * The style pairing is left out on purpose: "beige chinos" should not make a shirt match "beige".
 */
export function searchScore(p: StoreProduct, text: string): number {
  const typed = words(text);
  if (typed.length === 0) return 0;
  const strong = haystack([p.name, ...p.colors.map((c) => COLORS[c]?.name), ...p.keywords]);
  if (typed.every((w) => strong.includes(w))) return 2;
  const all = strong + haystack([p.subtitle, p.description, p.categoryName, p.brandName, p.collar, p.fit]);
  return typed.every((w) => all.includes(w)) ? 1 : 0;
}

export const matchesSearch = (p: StoreProduct, text: string) => searchScore(p, text) > 0;

/** Matching products, best matches first. */
export const searchProducts = (products: StoreProduct[], text: string) =>
  products
    .map((p) => ({ p, score: searchScore(p, text) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.p);
