import { lazy, Suspense } from 'react';
import { useRoute } from './router.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import Product from './pages/Product.jsx';
import Fabric from './pages/Fabric.jsx';
import About from './pages/About.jsx';
import Returns from './pages/Returns.jsx';
import Contact from './pages/Contact.jsx';
import { Privacy, RefundCancellation, Shipping, Terms } from './pages/Legal.jsx';
import Wishlist from './pages/Wishlist.tsx';
import NotFound from './pages/NotFound.jsx';
import { useCart } from './features/cart/CartContext.tsx';
import { CatalogGate } from './features/catalog/CatalogContext.tsx';
import { authRoute } from './routes/authRoutes.tsx';
import { BRAND, SITE_URL, useSeo } from './lib/seo.ts';
import { BUSINESS } from './data/policy.js';

const PAGES = {
  '/': {
    title: `Pure Linen Shirts for Men | 100% European Flax – ${BRAND}`,
    description: 'Premium pure linen shirts for men, woven from 100% European flax. Plastic-free craftsmanship, bio-enzyme washed softness, 11 colours. Easy size exchange.',
  },
  '/shop': {
    title: `Shop Pure Linen Shirts for Men – ${BRAND}`,
    description: 'Shop 100% pure European flax linen shirts for men in 11 colours: white, black, navy, sage green, olive, rust, powder blue, pink, mauve, taupe and ecru.',
  },
  '/fabric': { title: `Our Fabric: 100% European Flax Linen – ${BRAND}`, description: 'Why we use 100% pure European flax linen: breathable, durable and bio-enzyme washed for softness from the first wear.' },
  '/about': { title: `Our Story – ${BRAND}`, description: `${BRAND} makes pure linen shirts for men from 100% European flax, with plastic-free craftsmanship.` },
  '/returns': { title: `Size Exchange & Returns – ${BRAND}` },
  '/contact': { title: `Contact Us – ${BRAND}`, description: `Contact ${BRAND} customer care by WhatsApp, phone or email. ${BUSINESS.address}.` },
  '/terms': { title: `Terms & Conditions – ${BRAND}` },
  '/privacy': { title: `Privacy Policy – ${BRAND}` },
  '/refund-cancellation': { title: `Refund & Cancellation Policy – ${BRAND}` },
  '/shipping': { title: `Shipping Policy – ${BRAND}` },
};

const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: BRAND,
  legalName: BUSINESS.legalName,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/brand/apple-touch-icon.png`,
  email: BUSINESS.email,
  telephone: BUSINESS.phoneHref,
  address: { '@type': 'PostalAddress', streetAddress: 'Station Road, Sachin', addressLocality: 'Surat', addressRegion: 'Gujarat', postalCode: '394230', addressCountry: 'IN' },
};

/** Tags for every page except product pages, which set their own. Private pages are kept out of search. */
function pageSeo(path) {
  if (path.startsWith('/products/')) return undefined;
  const page = PAGES[path];
  if (!page) return { title: `${BRAND} – Pure Linen Shirts`, noindex: true };
  return { ...page, path, ...(path === '/' ? { jsonLd: organization } : {}) };
}

// Loaded only when a staff page is opened.
const AdminApp = lazy(() => import('./pages/admin/AdminApp.tsx'));

const NOT_FOUND_SEO = { title: `Page not found – ${BRAND}`, noindex: true };

/** The shop page for an address, or null when the shop has no such page. */
function storePage(path, query) {
  const auth = authRoute(path, query);
  if (auth) return auth; // account and sign-in pages
  if (path === '/') return <Home />;
  if (path === '/shop') return <CatalogGate><Shop query={query} /></CatalogGate>;
  if (path === '/fabric') return <Fabric />;
  if (path === '/about') return <About query={query} />;
  if (path === '/returns') return <Returns />;
  if (path === '/contact') return <Contact />;
  if (path === '/terms') return <Terms />;
  if (path === '/privacy') return <Privacy />;
  if (path === '/refund-cancellation') return <RefundCancellation />;
  if (path === '/shipping') return <Shipping />;
  if (path === '/wishlist') return <Wishlist />;
  if (path.startsWith('/products/')) return <CatalogGate><Product key={path} slug={path.slice(10)} query={query} /></CatalogGate>;
  return null;
}

export default function App() {
  const { path, query } = useRoute();
  const { toast } = useCart();
  const admin = path === '/admin' || path.startsWith('/admin/');
  const page = admin ? null : storePage(path, query);
  useSeo(admin || page ? pageSeo(path) : NOT_FOUND_SEO);

  if (admin) {
    return (
      <Suspense fallback={<div className="wrap auth"><span className="spinner" role="status" aria-label="Loading" /></div>}>
        <AdminApp path={path} />
      </Suspense>
    );
  }

  return (
    <>
      <Header path={path} />
      <main>{page ?? <NotFound />}</main>
      <Footer />
      <CartDrawer />
      <div className={`toast ${toast ? 'on' : ''}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}
