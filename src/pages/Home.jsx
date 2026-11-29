import { Link } from '../router.jsx';
import ProductImage from '../components/ProductImage.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { Craft, Reviews, ValueBar } from '../components/Sections.jsx';
import { products } from '../data/products.js';

// Drop a real photograph URL here to replace the illustrated hero.
const HERO_IMAGE = null;

export default function Home() {
  const featured = [...products].sort((a, b) => b.added - a.added).slice(0, 8);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1 className="serif">Find linen that matches your ease</h1>
            <p>Pure European flax, cut loose and finished by hand. Shirts that breathe through the heat and look better with every wash.</p>
            <Link to="/shop" className="btn btn-primary btn-pill hero-cta">Explore the Linen Collection</Link>
            <dl className="stats">
              <div><dt>100%</dt><dd>European Flax</dd></div>
              <div><dt>5</dt><dd>Natural Shades</dd></div>
              <div><dt>1,000+</dt><dd>Happy Customers</dd></div>
            </dl>
          </div>
          <div className="hero-art">
            {HERO_IMAGE ? (
              <img src={HERO_IMAGE} alt="Relaxed pure linen shirts in natural sunlight" />
            ) : (
              <>
                <div className="hero-shirt s1"><ProductImage color="olive" collar="Mandarin" /></div>
                <div className="hero-shirt s2"><ProductImage color="flax" collar="Classic Spread" /></div>
                <div className="hero-shirt s3"><ProductImage color="navy" collar="Mandarin" /></div>
              </>
            )}
            <svg className="sparkle sp1" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0C52 30 70 48 100 50 70 52 52 70 50 100 48 70 30 52 0 50 30 48 48 30 50 0Z" /></svg>
            <svg className="sparkle sp2" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0C52 30 70 48 100 50 70 52 52 70 50 100 48 70 30 52 0 50 30 48 48 30 50 0Z" /></svg>
          </div>
        </div>
      </section>

      <ValueBar />

      <section className="wrap section">
        <div className="sec-head">
          <h2 className="serif">New Arrivals</h2>
        </div>
        <div className="grid">
          {featured.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
        <div className="center"><Link to="/shop" className="btn btn-outline">View All Shirts</Link></div>
      </section>

      <Craft />
      <Reviews />
    </>
  );
}
