export const COLORS = {
  flax: { name: 'Natural Flax', hex: '#D8C9AA' },
  olive: { name: 'Olive', hex: '#66704C' },
  white: { name: 'Crisp White', hex: '#F5F2EB' },
  navy: { name: 'Navy', hex: '#27324A' },
  terracotta: { name: 'Terracotta', hex: '#B3623E' },
};

export const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
export const COLLARS = ['Mandarin', 'Classic Spread'];
export const FITS = ['Relaxed', 'Regular'];
export const FREE_SHIPPING_THRESHOLD = 2999;

// Gallery views, in order: drape / full shirt, fabric weave, collar, drape, stitching
export const VIEWS = ['model', 'weave', 'collar', 'drape', 'stitch'];
export const VIEW_LABELS = {
  model: 'Full shirt in sunlight',
  weave: 'Fabric weave close-up',
  collar: 'Collar detail',
  drape: 'Drape and fall',
  stitch: 'Placket, buttons and stitching',
};

const ALL = ['flax', 'olive', 'white', 'navy', 'terracotta'];

const raw = [
  { slug: 'alba-classic-linen-shirt', name: 'The Alba Shirt', subtitle: '60 Lea Pure Linen', price: 3499, collar: 'Classic Spread', fit: 'Relaxed', category: 'solid', colors: ALL, rating: 4.8, reviews: 214, added: 8 },
  { slug: 'kora-mandarin-linen-shirt', name: 'The Kora Shirt', subtitle: '60 Lea Pure Linen · Mandarin', price: 3499, collar: 'Mandarin', fit: 'Regular', category: 'solid', colors: ALL, rating: 4.9, reviews: 187, added: 7 },
  { slug: 'sora-relaxed-mandarin-shirt', name: 'The Sora Shirt', subtitle: '55 Lea Washed Linen', price: 3699, collar: 'Mandarin', fit: 'Relaxed', category: 'solid', colors: ['flax', 'olive', 'white', 'terracotta'], rating: 4.7, reviews: 96, added: 6 },
  { slug: 'daro-regular-linen-shirt', name: 'The Daro Shirt', subtitle: '60 Lea Pure Linen', price: 3299, collar: 'Classic Spread', fit: 'Regular', category: 'solid', colors: ['flax', 'white', 'navy', 'olive'], rating: 4.6, reviews: 132, added: 5 },
  { slug: 'tara-herringbone-linen-shirt', name: 'The Tara Shirt', subtitle: 'Herringbone Weave Linen', price: 3999, collar: 'Classic Spread', fit: 'Regular', category: 'textured', colors: ['flax', 'navy', 'olive'], rating: 4.8, reviews: 58, added: 4 },
  { slug: 'isa-stripe-mandarin-shirt', name: 'The Isa Shirt', subtitle: 'Yarn-Dyed Stripe Linen', price: 3799, collar: 'Mandarin', fit: 'Relaxed', category: 'textured', colors: ['white', 'navy', 'terracotta'], rating: 4.7, reviews: 41, added: 3 },
  { slug: 'vaan-long-line-linen-shirt', name: 'The Vaan Shirt', subtitle: '60 Lea Pure Linen · Long Line', price: 3599, collar: 'Classic Spread', fit: 'Relaxed', category: 'solid', colors: ['flax', 'white', 'terracotta', 'navy'], rating: 4.9, reviews: 73, added: 2 },
  { slug: 'noor-slim-mandarin-shirt', name: 'The Noor Shirt', subtitle: '60 Lea Pure Linen · Everyday', price: 3399, collar: 'Mandarin', fit: 'Regular', category: 'solid', colors: ['olive', 'white', 'navy', 'flax'], rating: 4.6, reviews: 64, added: 1 },
];

function stockFor(slug, color, size) {
  let h = 7;
  for (const c of slug + color + size) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = h % 10;
  if (size === 'M' || size === 'L') return r < 2 ? 2 : 6 + (h % 15);
  if (r < 2) return 0;
  if (r < 4) return 1 + ((h >> 3) % 3);
  return 5 + ((h >> 4) % 20);
}

export const products = raw.map((p, i) => ({
  ...p,
  id: i + 1,
  pattern: p.slug.includes('herringbone') ? 'herringbone' : p.slug.includes('stripe') ? 'stripe' : null,
  stock: Object.fromEntries(
    p.colors.map((c) => [c, Object.fromEntries(SIZES.map((s) => [s, stockFor(p.slug, c, s)]))])
  ),
}));

export const getProduct = (slug) => products.find((p) => p.slug === slug);

/** Whole rupees as ₹2,625; an amount with paise as ₹2,592.75, so what is shown is exactly what is charged. */
export const formatINR = (n) => {
  const value = Math.round(Number(n) * 100) / 100;
  return '₹' + value.toLocaleString('en-IN', Number.isInteger(value) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const valueProps = [
  { icon: 'flax', title: '100% Pure European Flax', text: 'Grown and spun in Normandy & Belgium' },
  { icon: 'wash', title: 'Pre-Shrunk & Bio-Washed', text: 'Soft from the very first wear' },
  { icon: 'wind', title: 'Breathable All-Day Weave', text: 'Built for Indian summers' },
  { icon: 'shell', title: 'Natural Mother of Pearl Buttons', text: 'Real mother-of-pearl, no plastic' },
];

// Garment measurements in inches, from the Meet at Ease size chart (v2).
// null = not measured yet; the size guide hides that size and asks the customer to message us.
export const measurements = {
  S: { Length: 28, Chest: 41, Shoulder: 17.5, Sleeve: 25 },
  M: { Length: 28.5, Chest: 43, Shoulder: 18, Sleeve: 25.25 },
  L: { Length: 29, Chest: 45, Shoulder: 18.5, Sleeve: 25.5 },
  XL: { Length: 29.5, Chest: 47, Shoulder: 19.25, Sleeve: 25.75 },
  XXL: null,
};
