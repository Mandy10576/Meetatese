import { useQuery } from '@tanstack/react-query';
import { listOrders, listProducts, listTaxonomy, lowStockVariants } from '../../features/admin/api';
import { Loading, Notice, useAction } from '../../components/admin/common';
import { SAMPLE_PREFIX, loadSampleProducts, removeSampleProducts } from '../../features/admin/sampleCatalogue';
import { useAuth } from '../../features/auth/AuthContext';
import { isUnpaidOnline } from '../../features/orders/api';
import { Link } from '../../router.jsx';

export default function Dashboard() {
  const { profile, user, isAdmin } = useAuth();
  const action = useAction();
  const products = useQuery({ queryKey: ['admin', 'products'], queryFn: listProducts });
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => listTaxonomy('categories') });
  const orders = useQuery({ queryKey: ['admin', 'orders'], queryFn: listOrders });
  const low = useQuery({ queryKey: ['admin', 'low-stock'], queryFn: lowStockVariants });
  const count = (status: string) => products.data?.filter((p) => p.status === status).length ?? '–';
  const hasSamples = Boolean(products.data?.some((p) => p.slug.startsWith(SAMPLE_PREFIX)));

  return (
    <>
      <h1 className="serif">Welcome, {profile?.full_name || user?.email}</h1>
      <ul className="stat-cards">
        <li><Link to="/admin/orders"><strong>{orders.data?.filter((o) => o.status === 'pending' && !isUnpaidOnline(o)).length ?? '–'}</strong><span>New orders</span></Link></li>
        <li><strong>{count('active')}</strong><span>Live products</span></li>
        <li><strong>{count('draft')}</strong><span>Drafts</span></li>
        <li><strong>{categories.data?.length ?? '–'}</strong><span>Categories</span></li>
        <li><strong>{low.data?.length ?? '–'}</strong><span>Low stock</span></li>
      </ul>

      {products.data && (hasSamples || products.data.length === 0) && (
        <div className="panel">
          <h2 className="serif">Sample products</h2>
          <p className="muted">
            {hasSamples
              ? 'Sample shirts are loaded. They are live on the shop, so you can see how categories, colours, sizes and stock look. Remove them before you launch.'
              : 'Not ready with your own products yet? Load eight sample shirts to see how the shop and this dashboard look with real data.'}
          </p>
          <Notice message={action.message} />
          <div className="form-actions">
            {!hasSamples && (
              <button type="button" className="btn btn-primary" disabled={action.busy} onClick={() => action.run(loadSampleProducts, 'Sample products added. Open the shop to see them.')}>
                {action.busy ? 'Adding…' : 'Load sample products'}
              </button>
            )}
            {hasSamples && isAdmin && (
              <button
                type="button" className="btn btn-outline" disabled={action.busy}
                onClick={() => window.confirm('Remove all sample products? Your own products are not affected.') && action.run(removeSampleProducts, 'Sample products removed.')}
              >
                {action.busy ? 'Removing…' : 'Remove sample products'}
              </button>
            )}
            {hasSamples && <Link className="btn btn-outline" to="/shop">View in shop</Link>}
          </div>
        </div>
      )}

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
