import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../features/auth/AuthContext';
import { STATUS_LABEL, getMyOrder } from '../../features/orders/api';
import { OrderView, type FullOrder } from '../../features/orders/OrderView';
import { Alert } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

export default function OrderDetail({ id, placed }: { id: string; placed: boolean }) {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['my-order', id], queryFn: () => getMyOrder(user!.id, id), enabled: Boolean(user) });
  const order = query.data as FullOrder | null | undefined;

  return (
    <div className="wrap auth">
      <div className="auth-card wide">
        {query.isPending && <span className="spinner address-spinner" role="status" aria-label="Loading order" />}
        {query.isError && <Alert kind="err">This order could not be loaded. Please try again.</Alert>}
        {query.data === null && <p className="muted">We could not find that order.</p>}
        {order && (
          <>
            {placed && <Alert kind="ok">Thank you! Your order has been placed. Pay the courier when it arrives.</Alert>}
            <h1 className="serif">{order.order_number}</h1>
            <span className="role-tag">{STATUS_LABEL[order.status]}</span>
            <OrderView order={order} />
          </>
        )}
        <div className="auth-foot"><p><Link to="/account/orders">All my orders</Link> · <Link to="/shop">Continue shopping</Link></p></div>
      </div>
    </div>
  );
}
