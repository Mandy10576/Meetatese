import { useQuery } from '@tanstack/react-query';
import { listProducts, listTaxonomy, lowStockVariants } from '../../features/admin/api';
import { Loading } from '../../components/admin/common';
import { useAuth } from '../../features/auth/AuthContext';
import { Link } from '../../router.jsx';

export default function Dashboard() {
  const { profile, user } = useAuth();
  const products = useQuery({ queryKey: ['admin', 'products'], queryFn: listProducts });
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => listTaxonomy('categories') });
  const low = useQuery({ queryKey: ['admin', 'low-stock'], queryFn: lowStockVariants });
  const count = (status: string) => products.data?.filter((p) => p.status === status).length ?? '–';

  return (
    <>
      <h1 className="serif">Welcome, {profile?.full_name || user?.email}</h1>
      <ul className="stat-cards">
        <li><strong>{count('active')}</strong><span>Live products</span></li>
        <li><strong>{count('draft')}</strong><span>Drafts</span></li>
        <li><strong>{categories.data?.length ?? '–'}</strong><span>Categories</span></li>
        <li><strong>{low.data?.length ?? '–'}</strong><span>Low stock</span></li>
      </ul>

      {products.data?.length === 0 && (
        <div className="panel">
          <h2 className="serif">Getting started</h2>
          <ol className="plain">
            <li>Add a <Link to="/admin/categories">category</Link> and, if you like, a <Link to="/admin/brands">brand</Link>.</li>
            <li>Create a <Link to="/admin/products/new">product</Link> and save it as a draft.</li>
            <li>Add its sizes, colours, stock and photos.</li>
            <li>Set the status to Active. The shop then shows your products instead of the samples.</li>
          </ol>
        </div>
      )}

      <div className="panel">
        <h2 className="serif">Low stock</h2>
        <Loading query={low}>
          {low.data?.length === 0 ? <p className="muted">Nothing is running low.</p> : (
            <ul className="rows">
              {low.data?.map((v) => (
                <li key={v.id}>
                  <Link to={`/admin/products/${v.product.id}`}>
                    <span><strong>{v.product.name}</strong><small>{v.color_name} · {v.size} · {v.sku}</small></span>
                    <span className="pill-status warn">{v.stock_quantity - v.reserved_quantity} left</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Loading>
      </div>
    </>
  );
}
