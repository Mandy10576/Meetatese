import { useState } from 'react';
import { Link } from '../router.jsx';
import { COLORS, formatINR } from '../data/products.js';
import Photo, { photosFor } from './Photo.jsx';
import { Stars } from './Icons.jsx';
import Swatches from './Swatches.jsx';
import HeartButton from '../features/wishlist/HeartButton.tsx';

export default function ProductCard({ product, initialColor = undefined }) {
  const [color, setColor] = useState(initialColor && product.colors.includes(initialColor) ? initialColor : product.colors[0]);
  // One-colour shirts link to the plain address, so search engines see a single URL per product.
  const url = product.colors.length > 1 ? `/products/${product.slug}?color=${color}` : `/products/${product.slug}`;
  return (
    <article className={`card ${photosFor(product, color).length === 1 ? 'one-photo' : ''}`}>
      <Link to={url} className="card-media" aria-label={`${product.name} in ${COLORS[color].name}`}>
        <Photo key={`m-${color}`} className="img-main" product={product} color={color} />
        {/* second photo on hover; a single photo stays as it is */}
        {photosFor(product, color).length !== 1 && <Photo key={`w-${color}`} className="img-alt" product={product} color={color} index={1} view="weave" />}
        {product.isNew && <span className="tag">New</span>}
      </Link>
      <HeartButton className="card-heart" productId={product.id} name={product.name} />
      <div className="card-body">
        <Swatches colors={product.colors} value={color} onChange={setColor} size="sm" />
        <h3><Link to={url}>{product.name}</Link></h3>
        <p className="muted sub">{product.subtitle}</p>
        {product.reviews > 0 && <p className="card-rate"><Stars rating={product.rating} /> <span>{product.rating}<span className="muted">/5</span></span></p>}
        <p className="price">{formatINR(product.price)}{product.compareAt > product.price && <s>{formatINR(product.compareAt)}</s>}</p>
      </div>
    </article>
  );
}
