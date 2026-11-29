import { useState } from 'react';
import { Link } from '../router.jsx';
import { PayIcon } from './Icons.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const { showToast } = useCart();
  const soon = (e) => { e.preventDefault(); showToast('This page is not part of the demo yet.'); };

  return (
    <footer className="footer">
      <div className="wrap"><div className="news-banner">
        <div className="news">
          <h3 className="serif">Get 10% off your first linen shirt</h3>
          <p className="muted">Join for early access to new colours, care tips and the occasional quiet sale.</p>
          {done ? (
            <p className="form-msg ok">Thank you — your code <strong>WELCOME10</strong> is on its way.</p>
          ) : (
            <form className="news-form" onSubmit={(e) => { e.preventDefault(); if (/\S+@\S+\.\S+/.test(email)) setDone(true); else showToast('Please enter a valid email.'); }}>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Email address" required />
              <button className="btn btn-primary" type="submit">Subscribe</button>
            </form>
          )}
        </div>
      </div></div>
      <div className="wrap footer-grid">
        <div className="brand-col"><span className="logo">MEET AT EASE</span><p className="muted">Pure linen shirts for the way the day moves. Woven from 100% European flax.</p></div>
        <div>
          <h4>Shop</h4>
          <ul>
            <li><Link to="/shop">Shop All</Link></li>
            <li><Link to="/shop?category=solid">Solid Linen</Link></li>
            <li><Link to="/shop?collar=Mandarin">Mandarin Collar</Link></li>
            <li><Link to="/shop?collar=Classic Spread">Classic Collar</Link></li>
            <li><Link to="/fabric">Our Fabric</Link></li>
          </ul>
        </div>
        <div>
          <h4>Customer Care</h4>
          <ul>
            {['Track Order', 'Size Exchange & Returns', 'Shipping Policy', 'Privacy Policy', 'Terms of Service'].map((l) => (
              <li key={l}><a href="#/" onClick={soon}>{l}</a></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} Meet at Ease · meetatease.in</span>
        <div className="pays" aria-label="Accepted payments">
          <PayIcon type="upi" /><PayIcon type="visa" /><PayIcon type="mc" /><PayIcon type="rupay" />
        </div>
      </div>
    </footer>
  );
}
