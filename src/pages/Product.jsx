import { useEffect, useRef, useState } from 'react';
import { Link, navigate } from '../router.jsx';
import { COLORS, SIZES, VIEWS, VIEW_LABELS, formatINR, getProduct, products } from '../data/products.js';
import ProductImage from '../components/ProductImage.jsx';
import Swatches from '../components/Swatches.jsx';
import Accordion from '../components/Accordion.jsx';
import SizeGuideModal from '../components/SizeGuideModal.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { Icon, Stars } from '../components/Icons.jsx';
import { useCart } from '../context/CartContext.jsx';
import { POLICY } from '../data/policy.js';
import { PromiseSeal } from '../components/Promise.jsx';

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
  const product = getProduct(slug);
  const { addItem, showToast } = useCart();
  const initial = query.get('color');
  const [color, setColor] = useState(product && product.colors.includes(initial) ? initial : product?.colors[0]);
  const [size, setSize] = useState(null);
  const [guide, setGuide] = useState(false);
  const [pin, setPin] = useState('');
  const [delivery, setDelivery] = useState(null);
  const [slide, setSlide] = useState(0);
  const galleryRef = useRef();

  useEffect(() => { setSize(null); setDelivery(null); setSlide(0); }, [slug]);
  useEffect(() => { if (product && initial && product.colors.includes(initial)) setColor(initial); }, [initial, slug]);

  if (!product) {
    return (
      <div className="wrap empty center">
        <p className="serif">We couldn’t find that shirt.</p>
        <Link to="/shop" className="btn btn-primary">Back to shop</Link>
      </div>
    );
  }

  const stock = product.stock[color];
  const pickColor = (c) => {
    setColor(c);
    if (size && product.stock[c][size] === 0) setSize(null);
  };

  const needSize = () => {
    showToast('Please select a size first.');
    document.getElementById('size-group')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const add = () => (size ? addItem(product.id, color, size, 1) : needSize());
  const buyNow = () => {
    if (!size) return needSize();
    addItem(product.id, color, size, 1, { openDrawer: false });
    showToast('Added — demo storefront, checkout is not connected yet.');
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

  const related = products.filter((p) => p.id !== product.id && (p.collar === product.collar || p.fit === product.fit)).slice(0, 4);

  return (
    <div className="wrap pdp-wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span>/</span><Link to="/shop">Shop</Link><span>/</span>
        <Link to={`/shop?collar=${product.collar}`}>{product.collar} Collar</Link><span>/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="pdp">
        <div className="gallery-col">
          <div className="gallery" ref={galleryRef} onScroll={onScroll}>
            {VIEWS.map((v) => (
              <ZoomTile key={v} label={VIEW_LABELS[v]}>
                <ProductImage color={color} collar={product.collar} pattern={product.pattern} view={v} />
              </ZoomTile>
            ))}
          </div>
          <div className="dots" aria-hidden="true">
            {VIEWS.map((v, i) => <span key={v} className={i === slide ? 'on' : ''} />)}
          </div>
        </div>

        <div className="info">
          <div className="info-in">
            <p className="eyebrow">{product.subtitle}</p>
            <h1 className="serif">{product.name}</h1>
            <div className="rating-row">
              <Stars rating={product.rating} />
              <span>{product.rating}</span>
              <a href="#/" onClick={(e) => { e.preventDefault(); document.getElementById('reviews-peek')?.scrollIntoView({ behavior: 'smooth' }); }} className="muted">({product.reviews} reviews)</a>
            </div>
            <p className="price lg">{formatINR(product.price)} <small className="muted">inclusive of all taxes</small></p>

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
                {SIZES.map((s) => {
                  const n = stock[s];
                  return (
                    <div key={s} className="size-wrap">
                      <button role="radio" aria-checked={size === s} disabled={n === 0} className={`size ${size === s ? 'on' : ''}`} onClick={() => setSize(s)} aria-label={n === 0 ? `${s}, out of stock` : `${s}${n <= 3 ? `, only ${n} left` : ''}`}>{s}</button>
                      {n > 0 && n <= 3 && <em>Only {n} left</em>}
                      {n === 0 && <em className="oos">Sold out</em>}
                    </div>
                  );
                })}
              </div>
              {size && stock[size] <= 3 && <p className="low">Hurry — only {stock[size]} left in {size}.</p>}
            </div>

            <div className="cta">
              <button className="btn btn-primary btn-block btn-lg" onClick={add}>Add to Cart — {formatINR(product.price)}</button>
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
                  <li><span>Fabric</span>100% pure European flax linen</li>
                  <li><span>Lea count</span>{product.subtitle.includes('55') ? '55 Lea' : '60 Lea'}</li>
                  <li><span>Weight</span>{product.pattern ? '165' : '145'} GSM — light, breathable</li>
                  <li><span>Buttons</span>Natural mother-of-pearl shell</li>
                  <li><span>Finish</span>Pre-shrunk, enzyme bio-washed</li>
                  <li><span>Collar</span>{product.collar}</li>
                </ul>
              ) },
              { title: 'Fit & Styling Notes', content: (
                <p>{product.fit === 'Relaxed' ? 'A relaxed, easy fall through the body with dropped shoulders and generous sleeves.' : 'A regular, clean fit that skims the body without clinging.'} Model is 5′10″, 74 kg, wearing size L. Wear untucked over shorts, or tucked with tailored chinos. Roll the sleeves twice for the classic linen look.</p>
              ) },
              { title: 'Wash & Care', content: (
                <ul className="plain">
                  <li>Machine wash cold, gentle cycle, with similar colours</li>
                  <li>Use mild detergent — no bleach or fabric softener</li>
                  <li>Line dry in shade; avoid tumble drying</li>
                  <li>Iron damp on medium heat, or skip it — wrinkles are the charm</li>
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
        <div><strong>{formatINR(product.price)}</strong><small className="muted">{size ? `${COLORS[color].name} · ${size}` : 'Select a size'}</small></div>
        <button className="btn btn-primary" onClick={add}>Add to Cart</button>
      </div>

      <SizeGuideModal open={guide} onClose={() => setGuide(false)} selectedSize={size} />
    </div>
  );
}
