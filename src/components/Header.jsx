import { useEffect, useRef, useState } from 'react';
import { Link, navigate } from '../router.jsx';
import { Icon } from './Icons.jsx';
import { useCart } from '../features/cart/CartContext.tsx';
import { formatINR } from '../data/products.js';
import Photo from './Photo.jsx';
import { useCatalog } from '../features/catalog/CatalogContext.tsx';
import { searchProducts } from '../features/catalog/search.ts';
import Logo from './Logo.jsx';
import Greeting from '../features/auth/Greeting.tsx';
import { useAuth } from '../features/auth/AuthContext.tsx';
import { useWishlist } from '../features/wishlist/WishlistContext.tsx';
import { useScrollLock } from '../hooks.js';

const NAV = [
  { label: 'Shop All', to: '/shop' },
  { label: 'White Linen', to: '/products/cloud-white-pure-linen-shirt-men' },
  { label: 'Black Linen', to: '/products/midnight-black-pure-linen-shirt-men' },
  { label: 'Navy Linen', to: '/products/ocean-navy-pure-linen-shirt-men' },
  { label: 'Our Fabric', to: '/fabric' },
  { label: 'Our Story', to: '/about' },
];

export default function Header({ path }) {
  const { count, setOpen } = useCart();
  const { user } = useAuth();
  const wishlist = useWishlist();
  const { products } = useCatalog();
  const accountPath = user ? '/account' : '/login';
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState('');
  const [bar, setBar] = useState(true);
  const inputRef = useRef();
  useScrollLock(menu || search);

  useEffect(() => { setMenu(false); setSearch(false); setQ(''); }, [path]);
  useEffect(() => { if (search) inputRef.current?.focus(); }, [search]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setMenu(false); setSearch(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = q.trim() ? searchProducts(products, q).slice(0, 8) : [];

  return (
    <>
      {bar && (
        <div className="announce">
          <span>Complimentary Shipping on Prepaid Orders Above ₹2,999 <span className="sep">|</span> 100% Pure European Flax. <Link to="/shop">Shop Now</Link></span>
          <button className="announce-x" aria-label="Dismiss announcement" onClick={() => setBar(false)}><Icon name="close" size={16} /></button>
        </div>
      )}
      <header className="header">
        <div className="header-in">
          <button className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
          <Link to="/" className="logo" aria-label="Meet at Ease — home"><Logo /></Link>
          <nav className="nav" aria-label="Primary">
            {NAV.map((n) => <Link key={n.label} to={n.to}>{n.label}</Link>)}
          </nav>
          <button className="search-pill" onClick={() => setSearch(true)} aria-label="Search"><Icon name="search" size={20} /><span>Search for linen shirts…</span></button>
          <div className="header-actions">
            <button className="icon-btn search-icon" aria-label="Search" onClick={() => setSearch(true)}><Icon name="search" /></button>
            <Link to={accountPath} className={`icon-btn hide-sm account-link ${user ? 'signed-in' : ''}`} aria-label={user ? 'My account' : 'Sign in'}><Icon name="user" /></Link>
            <Link to="/wishlist" className="icon-btn" aria-label={`Wishlist, ${wishlist.ids.length} saved`}>
              <Icon name="heart" />
              {wishlist.ids.length > 0 && <span className="badge" key={wishlist.ids.length}>{wishlist.ids.length}</span>}
            </Link>
            <button className="icon-btn" aria-label={`Open cart, ${count} items`} onClick={() => setOpen(true)}>
              <Icon name="bag" />
              {count > 0 && <span className="badge" key={count}>{count}</span>}
            </button>
          </div>
        </div>
        <Greeting />
      </header>

      <div className={`scrim ${menu ? 'on' : ''}`} onClick={() => setMenu(false)} />
      <aside className={`mobile-menu ${menu ? 'on' : ''}`} aria-hidden={!menu}>
        <div className="mm-head">
          <span className="logo" role="img" aria-label="Meet at Ease"><Logo /></span>
          <button className="icon-btn" aria-label="Close menu" onClick={() => setMenu(false)}><Icon name="close" /></button>
        </div>
        <nav>
          {NAV.map((n) => <Link key={n.label} to={n.to}>{n.label}</Link>)}
          <Link to="/wishlist">Wishlist</Link>
        </nav>
        <Link to={accountPath} className="mm-account" onClick={() => setMenu(false)}><Icon name="user" size={20} /> {user ? 'My account' : 'Sign in'}</Link>
      </aside>

      <div className={`search-overlay ${search ? 'on' : ''}`} aria-hidden={!search}>
        <div className="search-in">
          <div className="search-field">
            <Icon name="search" />
            <input
              ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by colour: sage, beige, powder blue…"
              onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { setSearch(false); navigate(`/shop?q=${encodeURIComponent(q.trim())}`); } }}
            />
            <button className="icon-btn" aria-label="Close search" onClick={() => setSearch(false)}><Icon name="close" /></button>
          </div>
          {q.trim() && (
            <ul className="search-results">
              {results.length === 0 && <li className="muted">No shirts match “{q}”.</li>}
              {results.map((p) => (
                <li key={p.id}>
                  <Link to={`/products/${p.slug}`} onClick={() => setSearch(false)}>
                    <span className="sr-thumb"><Photo product={p} color={p.colors[0]} /></span>
                    <span><strong>{p.name}</strong><small>{p.subtitle}</small></span>
                    <span className="price">{formatINR(p.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="search-scrim" onClick={() => setSearch(false)} />
      </div>
    </>
  );
}
