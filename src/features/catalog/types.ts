export interface Variant {
  id: string;
  sku: string;
  price: number;
  compareAt: number | null;
  available: number;
}

export interface ProductPhoto {
  url: string;
  /** Colour key this photo shows; null means it suits every colour. */
  color: string | null;
  alt: string;
}

/** The shape every storefront screen works with. */
export interface StoreProduct {
  id: string | number;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  /** Styling suggestion shown under the description. */
  stylePairing: string;
  /** Synonyms the shop search matches, such as "sage" or "onion pink". */
  keywords: string[];
  /** HTML <title> and meta description; null means build them from the name. */
  seoTitle: string | null;
  seoDescription: string | null;
  /** Lowest variant price, in rupees. */
  price: number;
  compareAt: number | null;
  category: string | null;
  categoryName: string | null;
  brand: string | null;
  brandName: string | null;
  collar: string | null;
  fit: string | null;
  attributes: Record<string, string>;
  colors: string[];
  sizes: string[];
  /** Available units by colour, then size. */
  stock: Record<string, Record<string, number>>;
  variants: Record<string, Record<string, Variant>>;
  photos: ProductPhoto[];
  rating: number;
  reviews: number;
  /** Higher is newer. */
  added: number;
  isNew: boolean;
  featured: boolean;
  pattern: string | null;
}
