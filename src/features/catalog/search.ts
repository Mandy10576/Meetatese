import { COLORS } from './options';
import type { StoreProduct } from './types';

/** Every word typed must appear somewhere in the product's details. */
export function matchesSearch(p: StoreProduct, text: string): boolean {
  const haystack = [
    p.name, p.subtitle, p.description, p.categoryName, p.brandName, p.collar, p.fit,
    ...p.colors.map((c) => COLORS[c]?.name),
  ].filter(Boolean).join(' ').toLowerCase();
  return text.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}
