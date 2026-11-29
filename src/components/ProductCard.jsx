import { useState } from 'react';
import { Link } from '../router.jsx';
import { COLORS, formatINR } from '../data/products.js';
import ProductImage from './ProductImage.jsx';
import { Stars } from './Icons.jsx';
import Swatches from './Swatches.jsx';

export default function ProductCard({ product, initialColor }) {
  const [color, setColor] = useState(initialColor && product.colors.includes(initialColor) ? initialColor : product.colors[0]);
  const url = `/product/${product.slug}?color=${color}`;
  return (
    <article className="card">
      <Link to={url} className="card-media" aria-label={`${product.name} in ${COLORS[color].name}`}>
        <ProductImage key={`m-${color}`} className="img-main" color={color} collar={product.collar} pattern={product.pattern} view="model" />
        <ProductImage key={`w-${color}`} className="img-alt" color={color} collar={product.collar} pattern={product.pattern} view="weave" />
        {product.added >= 7 && <span className="tag">New</span>}
      </Link>
      <div className="card-body">
        <Swatches colors={product.colors} value={color} onChange={setColor} size="sm" />
        <h3><Link to={url}>{product.name}</Link></h3>
        <p className="muted sub">{product.subtitle}</p>
        <p className="card-rate"><Stars rating={product.rating} /> <span>{product.rating}<span className="muted">/5</span></span></p>
        <p className="price">{formatINR(product.price)}</p>
      </div>
    </article>
  );
}
