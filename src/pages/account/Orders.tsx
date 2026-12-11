import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../features/auth/AuthContext';
import { isUnpaidOnline, listMyOrders, statusLabel } from '../../features/orders/api';
import { Alert } from '../../features/auth/ui';
import { formatINR } from '../../data/products.js';
import { Link } from '../../router.jsx';

export default function Orders() {
  const { user } = useAuth();
  const orders = useQuery({ queryKey: ['my-orders', user?.id], queryFn: () => listMyOrders(user!.id), enabled: Boolean(user) });

  return (
    <div className="wrap auth">
      <div className="auth-card wide">
        <h1 className="serif">My orders</h1>
        {orders.isPending && <span className="spinner address-spinner" role="status" aria-label="Loading orders" />}
        {orders.isError && (
          <>
            <Alert kind="err">Your orders could not be loaded. Please try again.</Alert>
            <button type="button" className="btn btn-outline" onClick={() => void orders.refetch()}>Try again</button>
          </>
        )}
        {orders.data?.length === 0 && (
          <>
            <p className="muted">You have not placed an order yet.</p>
            <Link to="/shop" className="btn btn-primary">Start shopping</Link>
          </>
        )}
        <ul className="order-list">
          {orders.data?.map((o) => (
            <li key={o.id}>
              <Link to={`/account/orders/${o.id}`}>
                <span>
                  <strong>{o.order_number}</strong>
                  <small>{new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {o.order_items.reduce((n, i) => n + i.quantity, 0)} items</small>
                </span>
                <span className="order-side"><b>{formatINR(Number(o.grand_total))}</b><em className={`pill-status ${o.status === 'delivered' ? 'live' : o.status === 'cancelled' || isUnpaidOnline(o) ? 'warn' : ''}`}>{statusLabel(o)}</em></span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="auth-foot"><p><Link to="/account">Back to my account</Link></p></div>
      </div>
    </div>
  );
}
