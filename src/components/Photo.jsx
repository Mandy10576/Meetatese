import ProductImage from './ProductImage.jsx';
import { VIEW_LABELS } from '../data/products.js';

/** Photos for one colour: its own first, otherwise the shared ones. */
export function photosFor(product, color) {
  const own = product.photos.filter((p) => p.color === color);
  const shared = product.photos.filter((p) => p.color === null);
  const list = [...own, ...shared];
  return list.length ? list : product.photos;
}

/** A real product photo when one is uploaded, otherwise the drawn placeholder. */
export default function Photo({ product, color, index = 0, view = 'model', className = '' }) {
  const list = photosFor(product, color);
  if (list.length) {
    const photo = list[Math.min(index, list.length - 1)];
    return <img className={`pimg photo ${className}`} src={photo.url} alt={photo.alt || `${product.name}, ${VIEW_LABELS[view]}`} loading="lazy" decoding="async" />;
  }
  return <ProductImage className={className} color={color} collar={product.collar ?? undefined} pattern={product.pattern} view={view} />;
}
