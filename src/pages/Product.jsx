import { useEffect, useRef, useState } from 'react';
import { Link, navigate } from '../router.jsx';
import { COLORS, VIEWS, VIEW_LABELS, formatINR } from '../data/products.js';
import ProductImage from '../components/ProductImage.jsx';
import { photosFor } from '../components/Photo.jsx';
import { useCatalog } from '../features/catalog/CatalogContext.tsx';
import Swatches from '../components/Swatches.jsx';
import Accordion from '../components/Accordion.jsx';
import SizeGuideModal from '../components/SizeGuideModal.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { Icon, Stars } from '../components/Icons.jsx';
import { useCart } from '../features/cart/CartContext.tsx';
import HeartButton from '../features/wishlist/HeartButton.tsx';
import { POLICY } from '../data/policy.js';
import { PromiseSeal } from '../components/Promise.jsx';
import { BRAND, absoluteUrl, useSeo } from '../lib/seo.ts';

const MATERIAL = '100% Pure European Flax Linen';

/** Title, description, social tags and Product + Breadcrumb structured data for one shirt. */
function productSeo(product) {
  const path = `/products/${product.slug}`;
  const colours = product.colors.map((c) => COLORS[c]?.name).filter(Boolean);
  const all = Object.values(product.variants).flatMap((sizes) => Object.values(sizes));
  const lowest = all.reduce((a, b) => (b.price < a.price ? b : a), all[0]);
  const inStock = all.some((v) => v.available > 0);
  const images = product.photos.map((ph) => ph.url);
  const description = product.seoDescription
    || `${product.name} for men in 100% pure European flax linen. Plastic-free craftsmanship and bio-enzyme washed softness.`;
  const crumbs = [['Home', '/'], ['Shop', '/shop'], [product.name, path]];
  return {
    title: product.seoTitle || `${product.name} for Men – ${BRAND}`,
    description,
    path,
    image: images[0],
    type: 'product',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: product.description || description,
        url: absoluteUrl(path),
        ...(images.length ? { image: images } : {}),
        ...(colours.length ? { color: colours.join(', ') } : {}),
        material: MATERIAL,
        brand: { '@type': 'Brand', name: BRAND },
        ...(product.categoryName ? { category: product.categoryName } : {}),
        ...(all.length === 1 && all[0].sku ? { sku: all[0].sku } : {}),
        offers: {
          '@type': 'Offer',
          url: absoluteUrl(path),
          priceCurrency: 'INR',
          price: lowest.price.toFixed(2),
          availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: BRAND },
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absoluteUrl(to) })),
      },
    ],
  };
}

function ZoomTile({ children, label }) {
  const [zoom, setZoom] = useState(false);
  const [pos, setPos] = useState('50% 50%');
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <div
      className={`zoom ${zoom ? 'on' : ''}`} onMouseMove={move} onMouseLeave={() => setZoom(false)}
      onClick={() => setZoom(!zoom)} style={{ '--origin': pos }} role="button" tabIndex={0} aria-label={`Zoom: ${label}`}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setZoom(!zoom))}
    >
      {children}
      <span className="zoom-hint">{zoom ? 'Click to reset' : 'Click to zoom'}</span>
    </div>
  );
}

export default function Product({ slug, query }) {
  const { products } = useCatalog();
  const product = products.find((p) => p.slug === slug);
  useSeo(product ? productSeo(product) : { title: `Shirt not found – ${BRAND}`, noindex: true });
  if (!product) {
    return (
      <div className="wrap empty center">
        <p className="serif">We couldn’t find that shirt.</p>
        <Link to="/shop" className="btn btn-primary">Back to shop</Link>
      </div>
    );
  }
  return <ProductView key={product.id} product={product} products={products} query={query} />;
}

function ProductView({ product, products, query }) {
  const { slug } = product;
  const { addItem, showToast } = useCart();
  const initial = query.get('color');
  const [color, setColor] = useState(product.colors.includes(initial) ? initial : product.colors[0]);
  const [size, setSize] = useState(null);
  const [guide, setGuide] = useState(false);
  const [pin, setPin] = useState('');
  const [delivery, setDelivery] = useState(null);
  const [slide, setSlide] = useState(0);
  const galleryRef = useRef();

  useEffect(() => { setSize(null); setDelivery(null); setSlide(0); }, [slug]);
  useEffect(() => { if (initial && product.colors.includes(initial)) setColor(initial); }, [initial, slug]);

  const stock = product.stock[color] ?? {};
  const variants = product.variants[color] ?? {};
  // Price of the chosen size, otherwise the lowest price in this colour.
  const shownVariant = (size && variants[size]) || Object.values(variants).reduce((a, b) => (b.price < a.price ? b : a));
  const { price, compareAt } = shownVariant;
  const photos = photosFor(product, color);
  const details = product.attributes;
  const care = details.care ? details.care.split('\n').filter(Boolean) : null;
  const pickColor = (c) => {
    setColor(c);
    setSlide(0);
    galleryRef.current?.scrollTo({ left: 0 });
    if (size && !product.stock[c]?.[size]) setSize(null);
  };

  const needSize = () => {
    showToast('Please select a size first.');
    document.getElementById('size-group')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const add = () => (size ? addItem(product.id, color, size, 1) : needSize());
  const buyNow = () => {
    if (!size) return needSize();
    addItem(product.id, color, size, 1, { openDrawer: false });
    navigate('/checkout');
  };

  const checkPin = (e) => {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pin)) return setDelivery({ ok: false, text: 'Please enter a valid 6-digit pincode.' });
    const days = 2 + (Number(pin[0]) % 4);
    const d = new Date(); d.setDate(d.getDate() + days + 1);
    setDelivery({ ok: true, text: `Delivery by ${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · COD available` });
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    setSlide(Math.round(el.scrollLeft / el.clientWidth));
  };

  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || (p.collar && p.collar === product.collar)))
    .slice(0, 4);

  return (
    <div className="wrap pdp-wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span>/</span><Link to="/shop">Shop</Link><span>/</span>
        {product.categoryName && <><Link to={`/shop?category=${product.category}`}>{product.categoryName}</Link><span>/</span></>}
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <div className="gallery-col">
          <div className="gallery" ref={galleryRef} onScroll={onScroll}>
            {photos.length
              ? photos.map((photo) => (
                  <ZoomTile key={photo.url} label={photo.alt}>
                    <img className="pimg photo" src={photo.url} alt={photo.alt} />
                  </ZoomTile>
                ))
              : VIEWS.map((v) => (
                  <ZoomTile key={v} label={VIEW_LABELS[v]}>
                    <ProductImage color={color} collar={product.collar ?? undefined} pattern={product.pattern} view={v} />
                  </ZoomTile>
                ))}
          </div>
          <div className="dots" aria-hidden="true">
            {(photos.length ? photos : VIEWS).map((_, i) => <span key={i} className={i === slide ? 'on' : ''} />)}
          </div>
        </div>

        <div className="info">
          <div className="info-in">
            <p className="eyebrow">{product.subtitle}</p>
            <div className="title-row"><h1 className="serif">{product.name}</h1><HeartButton productId={product.id} name={product.name} /></div>
            {product.reviews > 0 && <div className="rating-row">
              <Stars rating={product.rating} />
              <span>{product.rating}</span>
              <a href="#reviews-peek" onClick={(e) => { e.preventDefault(); document.getElementById('reviews-peek')?.scrollIntoView({ behavior: 'smooth' }); }} className="muted">({product.reviews} reviews)</a>
            </div>}
            <p className="price lg">{formatINR(price)}{compareAt > price && <> <s>{formatINR(compareAt)}</s> <span className="off">{Math.round((1 - price / compareAt) * 100)}% off</span></>} <small className="muted">inclusive of all taxes</small></p>
            {product.description && <p className="description">{product.description}</p>}
            {product.stylePairing && <ul className="style-pairing"><li><em>Style Pairing:</em> {product.stylePairing}</li></ul>}

            <div className="opt">
              <p className="opt-label">Colour: <strong>{COLORS[color].name}</strong></p>
              <Swatches colors={product.colors} value={color} onChange={pickColor} />
            </div>

            <div className="opt" id="size-group">
              <div className="opt-row">
                <p className="opt-label">Size{size && <>: <strong>{size}</strong></>}</p>
                <button className="link-btn" onClick={() => setGuide(true)}><Icon name="ruler" size={17} /> Size &amp; Fit Guide</button>
              </div>
              <div className="sizes" role="radiogroup" aria-label="Size">
                {product.sizes.map((s) => {
                  const n = stock[s] ?? 0;
                  return (
                    <div key={s} className="size-wrap">
                      <button role="radio" aria-checked={size === s} disabled={n === 0} className={`size ${size === s ? 'on' : ''}`} onClick={() => setSize(s)} aria-label={n === 0 ? `${s}, out of stock` : `${s}${n <= 3 ? `, only ${n} left` : ''}`}>{s}</button>
                      {n > 0 && n <= 3 && <em>Only {n} left</em>}
                      {n === 0 && <em className="oos">Sold out</em>}
                    </div>
                  );
                })}
              </div>
              {size && stock[size] > 0 && stock[size] <= 3 && <p className="low">Hurry — only {stock[size]} left in {size}.</p>}
            </div>

            <div className="cta">
              <button className="btn btn-primary btn-block btn-lg" onClick={add}>Add to Cart — {formatINR(price)}</button>
              <button className="btn btn-outline btn-block btn-lg" onClick={buyNow}>Buy Now</button>
            </div>

            <form className="pin" onSubmit={checkPin}>
              <label htmlFor="pin"><Icon name="truck" size={18} /> Check delivery</label>
              <div>
                <input id="pin" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setDelivery(null); }} placeholder="6-digit pincode" />
                <button className="btn btn-outline" type="submit">Check</button>
              </div>
              {delivery && <p className={`form-msg ${delivery.ok ? 'ok' : 'err'}`}>{delivery.text}</p>}
            </form>

            <ul className="trust">
              <li><Icon name="swap" size={22} /><Link to="/returns">Easy {POLICY.windowDays}-Day<br />Size Exchange</Link></li>
              <li><Icon name="cash" size={22} /><span>Cash on Delivery<br />Available</span></li>
              <li><Icon name="lock" size={22} /><span>Secure UPI /<br />Card Checkout</span></li>
            </ul>

            <PromiseSeal />

            <Accordion items={[
              { title: 'Fabric & Specifications', content: (
                <ul className="specs">
                  {[
                    ['Brand', product.brandName],
                    ['Fabric', details.fabric],
                    ['Lea count', details.lea],
                    ['Weight', details.gsm && `${details.gsm} GSM`],
                    ['Buttons', details.buttons],
                    ['Finish', details.finish],
                    ['Collar', product.collar],
                    ['SKU', size && variants[size]?.sku],
                  ].filter(([, v]) => v).map(([k, v]) => <li key={k}><span>{k}</span>{v}</li>)}
                </ul>
              ) },
              { title: 'Fit & Styling Notes', content: (
                <p>{details.fit_notes || `${product.fit === 'Relaxed' ? 'A relaxed, easy fall through the body.' : 'A clean fit that skims the body without clinging.'} Wear untucked over shorts, or tucked with tailored chinos.`}</p>
              ) },
              { title: 'Wash & Care', content: (
                <ul className="plain">
                  {(care ?? [
                    'Machine wash cold, gentle cycle, with similar colours',
                    'Use mild detergent — no bleach or fabric softener',
                    'Line dry in shade; avoid tumble drying',
                    'Iron damp on medium heat, or skip it — wrinkles are the charm',
                  ]).map((line) => <li key={line}>{line}</li>)}
                </ul>
              ) },
            ]} />
          </div>
        </div>
      </div>

      <section className="related" id="reviews-peek">
        <div className="sec-head"><h2 className="serif">You may also like</h2></div>
        <div className="grid">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      </section>

      <div className="sticky-atc">
        <div><strong>{formatINR(price)}</strong><small className="muted">{size ? `${COLORS[color].name} · ${size}` : 'Select a size'}</small></div>
        <button className="btn btn-primary" onClick={add}>Add to Cart</button>
      </div>

      <SizeGuideModal open={guide} onClose={() => setGuide(false)} selectedSize={size} />
    </div>
  );
}
