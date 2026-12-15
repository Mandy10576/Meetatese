import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { NEXT_STATUSES, changeOrderStatus, getOrderForStaff, markCashCollected } from '../../features/admin/api';
import { STATUS_LABEL, isRefundDue, isRefundedUnsent, isUnpaidOnline, statusLabel, type OrderStatus } from '../../features/orders/api';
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

/** Seconds a status change waits, so a mis-click can be undone before anything changes or any email goes. */
const UNDO_SECONDS = 5;

interface PendingChange { status: OrderStatus; reason: string }

/** Holds a status change back for UNDO_SECONDS. Leaving the page early applies it straight away. */
function useDelayedChange(id: string, apply: (change: PendingChange) => void) {
  const queries = useQueryClient();
  const [pending, setPending] = useState<(PendingChange & { left: number }) | null>(null);
  const held = useRef<PendingChange | null>(null);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  useEffect(() => {
    if (!pending) return;
    if (pending.left <= 0) {
      const change = held.current;
      held.current = null;
      setPending(null);
      if (change) applyRef.current(change);
      return;
    }
    const timer = setTimeout(() => setPending((p) => p && { ...p, left: p.left - 1 }), 1000);
    return () => clearTimeout(timer);
  }, [pending]);

  // Closing the tab during the countdown would lose the change, so the browser asks first.
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  // Moving to another admin page during the countdown applies the change at once.
  useEffect(() => () => {
    const change = held.current;
    held.current = null;
    if (change) {
      void changeOrderStatus(id, change.status, change.reason)
        .catch(() => undefined)
        .finally(() => queries.invalidateQueries({ queryKey: ['admin'] }));
    }
  }, [id, queries]);

  return {
    pending,
    start: (change: PendingChange) => { held.current = change; setPending({ ...change, left: UNDO_SECONDS }); },
    undo: () => { held.current = null; setPending(null); },
  };
}

export default function OrderEditor({ id }: { id: string }) {
  const query = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => getOrderForStaff(id) });
  const action = useAction();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const order = query.data as FullOrder | null | undefined;
  const payment = order?.payments[0];
  const unpaid = Boolean(order && isUnpaidOnline(order));
  const refunded = Boolean(order && isRefundedUnsent(order));

  const delayed = useDelayedChange(id, ({ status, reason: why }) => {
    void action.run(() => changeOrderStatus(id, status, why), `Order is now ${STATUS_LABEL[status].toLowerCase()}.`);
  });
  const busy = action.busy || Boolean(delayed.pending);

  const change = (status: OrderStatus) => {
    action.clear();
    delayed.start({ status, reason: reason.trim() });
    setCancelling(false);
    setReason('');
  };

  /** Puts things back as they were; an undone cancellation keeps its reason. */
  const undo = () => {
    const held = delayed.pending;
    delayed.undo();
    if (held?.status === 'cancelled') {
      setCancelling(true);
      setReason(held.reason);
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
            {delayed.pending && (
              <div className="alert alert-ok undo-bar" role="status">
                <span>{delayed.pending.status === 'cancelled' ? 'Cancelling order' : `Marking as ${STATUS_LABEL[delayed.pending.status].toLowerCase()}`} in {delayed.pending.left}s…</span>
                <button type="button" className="btn btn-outline" onClick={undo}>Undo</button>
              </div>
            )}
            <section className="panel" aria-label="Actions">
              <h2 className="serif">Next step</h2>
              {NEXT_STATUSES[order.status].length === 0 && <p className="muted">This order is finished.</p>}
              {unpaid && <p>The customer has not paid yet. Do not send anything. If they do not pay within 30 minutes, the order is cancelled and the stock goes back on sale by itself.</p>}
              {refunded && <p><strong>This order was refunded.</strong> Do not send anything. Cancel it to put the stock back on sale.</p>}
              {isRefundDue(order) && <p><strong>Refund due.</strong> The customer paid online for this order. Open payment {payment?.razorpay_payment_id} in your Razorpay dashboard and choose Refund. This page updates by itself afterwards.</p>}
              <div className="form-actions">
                {NEXT_STATUSES[order.status].filter((s) => s !== 'cancelled' && !unpaid && !refunded).map((s) => (
                  <button key={s} type="button" className="btn btn-primary" disabled={busy} onClick={() => change(s)}>{ACTION_LABEL[s]}</button>
                ))}
                {NEXT_STATUSES[order.status].includes('cancelled') && !cancelling && (
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setCancelling(true)}>Cancel order</button>
                )}
                {order.payment_method === 'cod' && payment?.status === 'pending' && ['shipped', 'delivered'].includes(order.status) && (
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void action.run(() => markCashCollected(order.id), 'Cash marked as collected.')}>Mark cash collected</button>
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
                    <button type="button" className="btn btn-primary" disabled={busy || reason.trim().length < 3} onClick={() => change('cancelled')}>Confirm cancellation</button>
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
