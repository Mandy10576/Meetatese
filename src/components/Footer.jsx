import { useState } from 'react';
import { Link } from '../router.jsx';
import { PayIcon } from './Icons.jsx';
import Logo from './Logo.jsx';
import { useCart } from '../features/cart/CartContext.tsx';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const { showToast } = useCart();

  return (
    <footer className="footer">
      <div className="wrap"><div className="news-banner">
        <div className="news">
          <h3 className="serif">Get 5% off your first order</h3>
          <p className="muted">Join for early access to new colours, care tips and the occasional quiet sale.</p>
          {done ? (
            <p className="form-msg ok">Thank you. Use code <strong>WELCOME5</strong> in your cart for 5% off your first order.</p>
          ) : (
            <form className="news-form" onSubmit={(e) => { e.preventDefault(); if (/\S+@\S+\.\S+/.test(email)) setDone(true); else showToast('Please enter a valid email.'); }}>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Email address" required />
              <button className="btn btn-primary" type="submit">Subscribe</button>
            </form>
          )}
        </div>
      </div></div>
      <div className="wrap footer-grid">
        <div className="brand-col"><span className="footer-logo" role="img" aria-label="Meet at Ease"><Logo stacked /></span><p className="muted">Pure linen and natural fibres, made without compromise. <em>Meet</em> — a true companion.</p><p className="signoff">Purely Made. Naturally At Ease.</p></div>
        <div>
          <h4>Shop</h4>
          <ul>
            <li><Link to="/shop">Shop All</Link></li>
            <li><Link to="/fabric">Our Fabric</Link></li>
            <li><Link to="/about">Our Story</Link></li>
          </ul>
        </div>
        <div>
          <h4>Customer Care</h4>
          <ul>
            {[
              ['Track Order', '/account/orders'],
              ['Contact Us', '/contact'],
              ['Size Exchange & Returns', '/returns'],
              ['Refund & Cancellation', '/refund-cancellation'],
              ['Shipping Policy', '/shipping'],
              ['Privacy Policy', '/privacy'],
              ['Terms & Conditions', '/terms'],
            ].map(([l, to]) => <li key={l}><Link to={to}>{l}</Link></li>)}
          </ul>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} Meet at Ease · Rajkamal Emporium, Surat</span>
        <div className="pays" aria-label="Accepted payments">
          <span className="pay pay-razorpay" role="img" aria-label="Payments secured by Razorpay"><svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true"><rect x=".5" y="5.5" width="10" height="7" rx="1.5" fill="currentColor" /><path d="M2.8 5.5V3.9a2.7 2.7 0 0 1 5.4 0v1.6" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg><span>Secured by</span> <b>Razorpay</b></span>
          <span className="pays-break" aria-hidden="true" />
          <PayIcon type="upi" /><PayIcon type="visa" /><PayIcon type="mc" /><PayIcon type="rupay" />
        </div>
      </div>
    </footer>
  );
}
