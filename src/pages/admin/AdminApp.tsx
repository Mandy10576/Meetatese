import type { ReactElement } from 'react';
import Dashboard from './Dashboard';
import Products from './Products';
import ProductEditor from './ProductEditor';
import TaxonomyPage from './TaxonomyPage';
import Orders from './Orders';
import OrderEditor from './OrderEditor';
import Coupons from './Coupons';
import Settings from './Settings';
import AdminLogin from './AdminLogin';
import { RequireAuth } from '../../routes/guards';
import { useAuth } from '../../features/auth/AuthContext';
import { Link } from '../../router.jsx';
import Logo from '../../components/Logo.jsx';
import NotificationCenter from '../../components/admin/NotificationCenter';
import '../../admin.css';

const TABS = [
  { to: '/admin', label: 'Overview' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/brands', label: 'Brands' },
  { to: '/admin/coupons', label: 'Discounts', adminOnly: true },
  { to: '/admin/settings', label: 'Settings', adminOnly: true },
];

function page(path: string): ReactElement {
  if (path === '/admin') return <Dashboard />;
  if (path === '/admin/products') return <Products />;
  if (path === '/admin/orders') return <Orders />;
  if (path === '/admin/coupons') return <Coupons />;
  if (path === '/admin/settings') return <Settings />;
  const order = path.match(/^\/admin\/orders\/([0-9a-fA-F-]{36})$/)?.[1];
  if (order) return <OrderEditor key={order} id={order} />;
  if (path === '/admin/categories') return <TaxonomyPage key="categories" table="categories" />;
  if (path === '/admin/brands') return <TaxonomyPage key="brands" table="brands" />;
  const product = path.match(/^\/admin\/products\/(new|[0-9a-fA-F-]{36})$/)?.[1];
  if (product) return <ProductEditor key={product} id={product === 'new' ? null : product} />;
  return <p className="muted">That staff page does not exist.</p>;
}

/** The staff area has its own layout, separate from the shop. */
export default function AdminApp({ path }: { path: string }) {
  const { user, isAdmin, isStaff } = useAuth();
  if (path === '/admin/login') return <AdminLogin />;
  return (
    <div className="admin">
      <header className="admin-bar">
        <Link to="/admin" className="logo" aria-label="Meet at Ease staff area"><Logo /></Link>
        {isStaff && <span className="role-tag">{isAdmin ? 'Administrator' : 'Staff'}</span>}
        {isStaff && user && <NotificationCenter key={user.id} path={path} userId={user.id} />}
        <Link to="/" className="link-btn">View shop</Link>
        <Link to="/account" className="link-btn">Account</Link>
      </header>
      <RequireAuth path={path} staff loginPath="/admin/login">
        <div className="admin-body">
          <nav className="admin-nav" aria-label="Staff sections">
            {TABS.filter((t) => !t.adminOnly || isAdmin).map((t) => {
              const current = t.to === '/admin' ? path === t.to : path.startsWith(t.to);
              return <Link key={t.to} to={t.to} aria-current={current ? 'page' : undefined}>{t.label}</Link>;
            })}
          </nav>
          <main className="admin-main">{page(path)}</main>
        </div>
      </RequireAuth>
    </div>
  );
}
