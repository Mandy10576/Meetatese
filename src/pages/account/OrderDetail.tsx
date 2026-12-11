import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../features/auth/AuthContext';
import { getMyOrder, isRefundDue, isUnpaidOnline, statusLabel } from '../../features/orders/api';
import { OrderView, type FullOrder } from '../../features/orders/OrderView';
import { UnpaidOrder } from '../../features/orders/UnpaidOrder';
import { Alert } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

export default function OrderDetail({ id, placed }: { id: string; placed: boolean }) {
  const { user } = useAuth();
  const queries = useQueryClient();
  const [justPaid, setJustPaid] = useState(placed);
  const query = useQuery({ queryKey: ['my-order', id], queryFn: () => getMyOrder(user!.id, id), enabled: Boolean(user) });
  const order = query.data as FullOrder | null | undefined;
  const paid = order?.payments[0]?.status === 'paid';

  const refresh = async (event: 'paid' | 'updated') => {
    if (event === 'paid') setJustPaid(true);
    await Promise.all([query.refetch(), queries.invalidateQueries({ queryKey: ['my-orders'] })]);
  };

  return (
    <div className="wrap auth">
      <div className="auth-card wide">
        {query.isPending && <span className="spinner address-spinner" role="status" aria-label="Loading order" />}
        {query.isError && <Alert kind="err">This order could not be loaded. Please try again.</Alert>}
        {query.data === null && <p className="muted">We could not find that order.</p>}
        {order && (
          <>
            {justPaid && order.status === 'pending' && order.payment_method === 'cod' && <Alert kind="ok">Thank you! Your order has been placed. Pay the courier when it arrives.</Alert>}
            {justPaid && order.status === 'pending' && order.payment_method === 'razorpay' && paid && <Alert kind="ok">Thank you! Your payment was received and your order has been placed.</Alert>}
            {order.status === 'cancelled' && isRefundDue(order) && <Alert kind="ok">This order will not go ahead. Your payment is being refunded to the account you paid from.</Alert>}
            <h1 className="serif">{order.order_number}</h1>
            <span className="role-tag">{statusLabel(order)}</span>
            {isUnpaidOnline(order) && <UnpaidOrder order={order} justPaid={placed} onChange={refresh} />}
            <OrderView order={order} />
          </>
        )}
        <div className="auth-foot"><p><Link to="/account/orders">All my orders</Link> · <Link to="/shop">Continue shopping</Link></p></div>
      </div>
    </div>
  );
}
