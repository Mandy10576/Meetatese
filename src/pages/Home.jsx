import { Link } from '../router.jsx';
import ProductImage from '../components/ProductImage.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { Craft, Reviews, ValueBar } from '../components/Sections.jsx';
import { launchCollection } from '../data/launchCollection.js';
import { POLICY } from '../data/policy.js';
import { useCatalog, CatalogGate } from '../features/catalog/CatalogContext.tsx';
import { PromiseBanner } from '../components/Promise.jsx';

// Drop a real photograph URL here to replace the illustrated hero.
const HERO_IMAGE = null;

export default function Home() {
  const { products } = useCatalog();
  // Featured products first, then the newest.
  const featured = [...products].sort((a, b) => Number(b.featured) - Number(a.featured) || b.added - a.added).slice(0, 12);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">100% Pure European Flax</p>
            <h1 className="serif">Purely made.<br /><em>Naturally at ease.</em></h1>
            <p>Unblended linen, high quality threads and mother-of-pearl buttons. Nothing synthetic, nothing hidden — just shirts that breathe effortlessly and soften with time.</p>
            <Link to="/shop" className="btn btn-primary btn-pill hero-cta">Explore the Linen Collection</Link>
            <dl className="stats">
              <div><dt>100%</dt><dd>European Flax</dd></div>
              <div><dt>{launchCollection.length}+</dt><dd>Natural Shades</dd></div>
              <div><dt>{POLICY.windowDays}-Day</dt><dd>Size Exchange</dd></div>
            </dl>
          </div>
          <div className="hero-art">
            {HERO_IMAGE ? (
              <img src={HERO_IMAGE} alt="Relaxed pure linen shirts in natural sunlight" />
            ) : (
              <>
                <div className="hero-shirt s1"><ProductImage color="olive-green" collar="Classic Spread" /></div>
                <div className="hero-shirt s2"><ProductImage color="pale-yellow" collar="Classic Spread" /></div>
                <div className="hero-shirt s3"><ProductImage color="ocean-navy" collar="Classic Spread" /></div>
              </>
            )}
          </div>
        </div>
      </section>

      <ValueBar />

      <section className="wrap section">
        <div className="sec-head">
          <h2 className="serif">New Arrivals</h2>
        </div>
        <CatalogGate>
          <div className="grid">
            {featured.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </CatalogGate>
        <div className="center"><Link to="/shop" className="btn btn-outline">View All Shirts</Link></div>
      </section>

      <section className="ethos">
        <div className="wrap ethos-in">
          <p className="eyebrow">The Philosophy of Ease</p>
          <p className="serif ethos-quote">“When what you wear is pure, and how you live is right, you are always in your element.”</p>
          <Link to="/about" className="link-arrow">Read our story <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <Craft />
      <PromiseBanner />
      <Reviews />
    </>
  );
}
