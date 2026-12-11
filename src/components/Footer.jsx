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
            <li><Link to="/products/cloud-white-pure-linen-shirt-men">White Linen Shirt</Link></li>
            <li><Link to="/products/midnight-black-pure-linen-shirt-men">Black Linen Shirt</Link></li>
            <li><Link to="/products/ocean-navy-pure-linen-shirt-men">Navy Blue Linen Shirt</Link></li>
            <li><Link to="/products/misty-pista-pure-linen-shirt-men">Sage Green Linen Shirt</Link></li>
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
          <PayIcon type="upi" /><PayIcon type="visa" /><PayIcon type="mc" /><PayIcon type="rupay" />
        </div>
      </div>
    </footer>
  );
}
