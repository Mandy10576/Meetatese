import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NEXT_STATUSES, changeOrderStatus, getOrderForStaff, markCashCollected } from '../../features/admin/api';
import { STATUS_LABEL, isRefundDue, isUnpaidOnline, statusLabel, type OrderStatus } from '../../features/orders/api';
import { OrderView, type FullOrder } from '../../features/orders/OrderView';
import { Loading, Notice, useAction } from '../../components/admin/common';
import { Link } from '../../router.jsx';

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Confirm order', processing: 'Start packing', shipped: 'Mark as shipped', delivered: 'Mark as delivered',
  cancelled: 'Cancel order', return_requested: 'Return requested', returned: 'Mark as returned',
};

const EMAIL_LABEL: Record<string, string> = {
  order_placed: 'Order confirmation to customer', shop_new_order: 'New order alert to shop',
  order_shipped: 'Shipped email', order_delivered: 'Delivered email', order_cancelled: 'Cancelled email',
  refund_processed: 'Refund email',
};

interface EmailRow { id: string; kind: string; status: string; sent_at: string | null; last_error: string | null; created_at: string }

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Emails({ rows }: { rows: EmailRow[] }) {
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <section className="panel" aria-label="Emails">
      <h2 className="serif">Emails</h2>
      <ul className="order-emails">
        {sorted.map((e) => (
          <li key={e.id}>
            <span>{EMAIL_LABEL[e.kind] ?? e.kind}</span>
            <span className={e.status === 'failed' ? 'error' : 'muted'}>
              {e.status === 'sent' && e.sent_at ? `Sent ${when(e.sent_at)}`
                : e.status === 'failed' ? `Not sent: ${e.last_error ?? 'unknown error'}`
                : 'Waiting to send'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function OrderEditor({ id }: { id: string }) {
  const query = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => getOrderForStaff(id) });
  const action = useAction();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const order = query.data as FullOrder | null | undefined;
  const payment = order?.payments[0];
  const unpaid = Boolean(order && isUnpaidOnline(order));

  const change = async (status: OrderStatus) => {
    if (await action.run(() => changeOrderStatus(id, status, reason.trim()), `Order is now ${STATUS_LABEL[status].toLowerCase()}.`)) {
      setCancelling(false);
      setReason('');
    }
  };

  return (
    <>
      <p><Link to="/admin/orders" className="link-btn">← All orders</Link></p>
      <Loading query={query}>
        {!order ? <p className="muted">This order was not found.</p> : (
          <>
            <div className="admin-head">
              <h1 className="serif">{order.order_number}</h1>
              <span className="role-tag">{statusLabel(order)}</span>
            </div>
            <Notice message={action.message} />
            <section className="panel" aria-label="Actions">
              <h2 className="serif">Next step</h2>
              {NEXT_STATUSES[order.status].length === 0 && <p className="muted">This order is finished.</p>}
              {unpaid && <p>The customer has not paid yet. Do not send anything. If they do not pay within 30 minutes, the order is cancelled and the stock goes back on sale by itself.</p>}
              {isRefundDue(order) && <p><strong>Refund due.</strong> The customer paid online for this order. Open payment {payment?.razorpay_payment_id} in your Razorpay dashboard and choose Refund. This page updates by itself afterwards.</p>}
              <div className="form-actions">
                {NEXT_STATUSES[order.status].filter((s) => s !== 'cancelled' && !unpaid).map((s) => (
                  <button key={s} type="button" className="btn btn-primary" disabled={action.busy} onClick={() => void change(s)}>{ACTION_LABEL[s]}</button>
                ))}
                {NEXT_STATUSES[order.status].includes('cancelled') && !cancelling && (
                  <button type="button" className="btn btn-outline" disabled={action.busy} onClick={() => setCancelling(true)}>Cancel order</button>
                )}
                {order.payment_method === 'cod' && payment?.status === 'pending' && ['shipped', 'delivered'].includes(order.status) && (
                  <button type="button" className="btn btn-outline" disabled={action.busy} onClick={() => void action.run(() => markCashCollected(order.id), 'Cash marked as collected.')}>Mark cash collected</button>
                )}
              </div>
              {cancelling && (
                <div className="sub-panel">
                  <label className="note-field">
                    <span>Why is it being cancelled?</span>
                    <textarea rows={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </label>
                  <p className="muted small">The reserved stock goes back on sale.{payment?.status === 'paid' && order.payment_method === 'razorpay' && ' The customer has already paid, so you will also need to refund them in Razorpay.'}</p>
                  <div className="form-actions">
                    <button type="button" className="btn btn-primary" disabled={action.busy || reason.trim().length < 3} onClick={() => void change('cancelled')}>Confirm cancellation</button>
                    <button type="button" className="btn btn-outline" onClick={() => setCancelling(false)}>Keep order</button>
                  </div>
                </div>
              )}
              {order.status === 'shipped' && <p className="muted small">Stock leaves the shelf when an order is marked as shipped.</p>}
            </section>
            <section className="panel">
              <OrderView order={order} />
              {payment?.razorpay_payment_id && <p className="muted small">Razorpay payment: {payment.razorpay_payment_id}</p>}
              {payment?.failure_reason && <p className="muted small">Payment note: {payment.failure_reason}</p>}
              {order.customer_email && <p className="muted small">Customer email: {order.customer_email}</p>}
              {order.customer_note && <p className="small"><strong>Customer note:</strong> {order.customer_note}</p>}
              {order.cancel_reason && <p className="small"><strong>Cancelled because:</strong> {order.cancel_reason}</p>}
            </section>
            <Emails rows={(query.data as { email_outbox?: EmailRow[] } | null)?.email_outbox ?? []} />
          </>
        )}
      </Loading>
    </>
  );
}
