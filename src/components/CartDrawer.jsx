import { useState } from 'react';
import { useCart } from '../features/cart/CartContext.tsx';
import { COLORS, formatINR } from '../data/products.js';
import { useSettings } from '../features/settings/useSettings.ts';
import { Icon } from './Icons.jsx';
import Photo from './Photo.jsx';
import { Link } from '../router.jsx';
import { useEscape, useScrollLock } from '../hooks.js';

export default function CartDrawer() {
  const { open, setOpen, lines, subtotal, discount, total, code, remaining, progress, count, setQty, removeItem, applyCode, clearCode } = useCart();
  const { freeShippingThreshold: FREE_SHIPPING_THRESHOLD, codEnabled, onlineEnabled } = useSettings();
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState(null);
  const close = () => setOpen(false);
  useScrollLock(open);
  useEscape(open, close);

  const submit = async (e) => {
    e.preventDefault();
    const r = await applyCode(input);
    setMsg(r);
    if (r.ok) setInput('');
  };

  return (
    <>
      <div className={`scrim ${open ? 'on' : ''}`} onClick={close} />
      <aside className={`drawer ${open ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label="Shopping cart" aria-hidden={!open}>
        <div className="drawer-head">
          <h2>Your Cart <span className="muted">({count})</span></h2>
          <button className="icon-btn" aria-label="Close cart" onClick={close}><Icon name="close" /></button>
        </div>

        <div className="ship-bar">
          <p>
            {remaining > 0
              ? <>Add <strong>{formatINR(remaining)}</strong> more to unlock Free Express Shipping</>
              : <><Icon name="check" size={16} /> You’ve unlocked <strong>Free Express Shipping</strong></>}
          </p>
          <div className="track" role="progressbar" aria-valuemin={0} aria-valuemax={FREE_SHIPPING_THRESHOLD} aria-valuenow={Math.min(total, FREE_SHIPPING_THRESHOLD)}>
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        </div>

        <div className="drawer-body">
          {lines.length === 0 ? (
            <div className="empty">
              <p className="serif">Your cart is quietly empty.</p>
              <p className="muted">Breathable linen is a few clicks away.</p>
              <Link to="/shop" className="btn btn-primary" onClick={close}>Shop All Linen</Link>
            </div>
          ) : (
            <ul className="lines">
              {lines.map((l) => (
                <li key={l.key}>
                  <Link to={l.product.colors.length > 1 ? `/products/${l.product.slug}?color=${l.color}` : `/products/${l.product.slug}`} onClick={close} className="line-img">
                    <Photo product={l.product} color={l.color} />
                  </Link>
                  <div className="line-info">
                    <div className="line-top">
                      <div>
                        <strong>{l.product.name}</strong>
                        <small>{COLORS[l.color].name} · Size {l.size}</small>
                      </div>
                      <span className="price">{formatINR(l.lineTotal)}</span>
                    </div>
                    <div className="line-bottom">
                      <div className="stepper" aria-label="Quantity">
                        <button aria-label="Decrease quantity" onClick={() => setQty(l.key, l.qty - 1)}><Icon name="minus" size={16} /></button>
                        <span aria-live="polite">{l.qty}</span>
                        <button aria-label="Increase quantity" onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= l.product.stock[l.color][l.size]}><Icon name="plus" size={16} /></button>
                      </div>
                      <button className="link-btn" onClick={() => removeItem(l.key)}><Icon name="trash" size={16} /> Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer-foot">
            <form className="code-form" onSubmit={submit}>
              <input value={input} onChange={(e) => { setInput(e.target.value); setMsg(null); }} placeholder="Discount code" aria-label="Discount code" />
              <button type="submit" className="btn btn-outline">Apply</button>
            </form>
            {msg && <p className={`form-msg ${msg.ok ? 'ok' : 'err'}`}>{msg.msg}</p>}
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
              {discount > 0 && (
                <div className="disc"><dt>Discount ({code}) <button className="link-btn" onClick={clearCode}>remove</button></dt><dd>−{formatINR(discount)}</dd></div>
              )}
              <div><dt>Shipping</dt><dd>{remaining > 0 ? 'Calculated at checkout' : 'Free'}</dd></div>
              <div className="grand"><dt>Total <small>(incl. taxes)</small></dt><dd>{formatINR(total)}</dd></div>
            </dl>
            <Link to="/checkout" className="btn btn-primary btn-block" onClick={close}>Proceed to Checkout</Link>
            <p className="secure"><Icon name="lock" size={14} /> {[codEnabled && 'Cash on Delivery', onlineEnabled && 'UPI, cards and netbanking'].filter(Boolean).join(' · ')}</p>
          </div>
        )}
      </aside>
    </>
  );
}
