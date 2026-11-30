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
import { useCart } from './context/CartContext.jsx';
import { authRoute } from './routes/authRoutes.tsx';

export default function App() {
  const { path, query } = useRoute();
  const { toast } = useCart();

  let page = authRoute(path, query);
  if (page) { /* account and sign-in pages */ }
  else if (path === '/') page = <Home />;
  else if (path === '/shop') page = <Shop query={query} />;
  else if (path === '/fabric') page = <Fabric />;
  else if (path === '/about') page = <About query={query} />;
  else if (path === '/returns') page = <Returns />;
  else if (path.startsWith('/product/')) page = <Product key={path} slug={path.slice(9)} query={query} />;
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
