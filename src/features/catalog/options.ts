import { COLORS as PALETTE } from '../../data/products.js';

/** Colour key → name and swatch. Colours from the database are added as they load. */
export const COLORS = PALETTE as Record<string, { name: string; hex: string }>;

export const slugify = (text: string) =>
  text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function registerColor(name: string, hex: string | null): string {
  const known = Object.keys(COLORS).find((k) => COLORS[k]?.name.toLowerCase() === name.trim().toLowerCase());
  if (known) return known;
  const key = slugify(name) || 'colour';
  COLORS[key] = { name: name.trim(), hex: hex ?? '#C9BFAE' };
  return key;
}

export const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];

export function sortSizes(sizes: Iterable<string>): string[] {
  const rank = (s: string) => {
    const i = SIZE_ORDER.indexOf(s.toUpperCase());
    return i === -1 ? SIZE_ORDER.length : i;
  };
  return [...new Set(sizes)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }));
}
