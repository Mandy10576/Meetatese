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
import { useCart } from './features/cart/CartContext.tsx';
import { CatalogGate } from './features/catalog/CatalogContext.tsx';
import { authRoute } from './routes/authRoutes.tsx';

// Loaded only when a staff page is opened.
const AdminApp = lazy(() => import('./pages/admin/AdminApp.tsx'));

export default function App() {
  const { path, query } = useRoute();
  const { toast } = useCart();

  if (path === '/admin' || path.startsWith('/admin/')) {
    return (
      <Suspense fallback={<div className="wrap auth"><span className="spinner" role="status" aria-label="Loading" /></div>}>
        <AdminApp path={path} />
      </Suspense>
    );
  }

  let page = authRoute(path, query);
  if (page) { /* account and sign-in pages */ }
  else if (path === '/') page = <Home />;
  else if (path === '/shop') page = <CatalogGate><Shop query={query} /></CatalogGate>;
  else if (path === '/fabric') page = <Fabric />;
  else if (path === '/about') page = <About query={query} />;
  else if (path === '/returns') page = <Returns />;
  else if (path === '/contact') page = <Contact />;
  else if (path === '/terms') page = <Terms />;
  else if (path === '/privacy') page = <Privacy />;
  else if (path === '/refund-cancellation') page = <RefundCancellation />;
  else if (path === '/shipping') page = <Shipping />;
  else if (path === '/wishlist') page = <Wishlist />;
  else if (path.startsWith('/product/')) page = <CatalogGate><Product key={path} slug={path.slice(9)} query={query} /></CatalogGate>;
  else page = <Home />;

  return (
    <>
      <Header path={path} />
      <main>{page}</main>
      <Footer />
      <CartDrawer />
      <div className={`toast ${toast ? 'on' : ''}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}
