import { Icon, Stars } from './Icons.jsx';
import ProductImage from './ProductImage.jsx';
import { Link } from '../router.jsx';
import { reviews, valueProps } from '../data/products.js';

export function ValueBar() {
  return (
    <section className="values" aria-label="Why our linen">
      <div className="wrap values-grid">
        {valueProps.map((v) => (
          <div key={v.title} className="value">
            <Icon name={v.icon} size={30} strokeWidth={1.4} />
            <h3>{v.title}</h3>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Craft() {
  return (
    <section className="craft" id="fabric">
      <div className="craft-media">
        <ProductImage view="weave" color="flax" alt="Close-up of a natural flax linen weave" />
        <div className="craft-chip"><ProductImage view="collar" color="olive" collar="Classic Spread" /></div>
      </div>
      <div className="craft-text">
        <p className="eyebrow">The Fabric</p>
        <h2 className="serif">Woven slowly, worn easily.</h2>
        <p>Our shirts begin as flax grown in the cool, damp fields of Normandy and Belgium. Long, strong fibres are spun into 60 lea yarn — fine enough to feel almost weightless, strong enough to soften for a decade.</p>
        <dl className="craft-points">
          <div><dt>Made for Indian weather</dt><dd>Linen’s hollow fibres pull moisture away and let air move. It feels up to 5° cooler than cotton on a humid afternoon, and dries in minutes.</dd></div>
          <div><dt>Pre-shrunk &amp; bio-washed</dt><dd>Enzyme-washed in small batches, so the hand is soft from day one — and the size you order is the size you keep.</dd></div>
          <div><dt>Care that’s simple</dt><dd>Machine wash cool, gentle cycle. Line dry in shade. Iron damp if you like it crisp — or not at all. Creases are character.</dd></div>
        </dl>
        <Link to="/shop" className="btn btn-outline">Shop the Collection</Link>
      </div>
    </section>
  );
}

export function Reviews() {
  return (
    <section className="reviews">
      <div className="wrap">
        <div className="sec-head">
          <p className="eyebrow">Verified Buyers</p>
          <h2 className="serif">Our happy customers</h2>
          <p className="muted"><Stars rating={4.8} /> 4.8 average from 1,000+ reviews</p>
        </div>
      </div>
      <div className="review-strip" tabIndex={0} aria-label="Customer reviews">
        {reviews.map((r) => (
          <figure key={r.name} className="review">
            <Stars rating={r.rating} />
            <figcaption><strong>{r.name}</strong><span className="verified" title="Verified buyer"><Icon name="check" size={12} strokeWidth={2.4} /></span></figcaption>
            <h3>{r.title}</h3>
            <blockquote>{r.text}</blockquote>
            <span className="fit-tag">{r.fit}</span>
            
          </figure>
        ))}
      </div>
    </section>
  );
}
