import { addressOf, STATUS_LABEL, type Order, type OrderEvent, type OrderItem, type Payment } from './api';
import { imageUrl } from '../catalog/api';
import { formatINR } from '../../data/products.js';

export type FullOrder = Order & { order_items: OrderItem[]; order_status_history: OrderEvent[]; payments: Payment[] };

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const PAYMENT_LABEL: Record<string, string> = {
  pending: 'Not paid yet', paid: 'Paid', authorized: 'Authorised', failed: 'Failed', cancelled: 'Cancelled',
  partially_refunded: 'Partly refunded', refunded: 'Refunded',
};

/** The details of one order, shared by customers and staff. */
export function OrderView({ order }: { order: FullOrder }) {
  const a = addressOf(order);
  const payment = order.payments[0];
  const history = [...order.order_status_history].sort((x, y) => x.created_at.localeCompare(y.created_at));
  const paymentStatus = payment?.status === 'pending' && order.payment_method === 'cod' ? 'Pay on delivery' : payment && PAYMENT_LABEL[payment.status];
  const method = order.payment_method === 'cod' ? 'Cash on Delivery' : 'Online payment';

  return (
    <div className="order-view">
      <p className="muted">Placed {when(order.created_at)}</p>
      <ul className="order-items">
        {order.order_items.map((i) => (
          <li key={i.id}>
            <span className="thumb">{i.image_path && <img src={imageUrl(i.image_path)} alt="" loading="lazy" />}</span>
            <span><strong>{i.product_name}</strong><small>{i.color_name} · {i.size} · Qty {i.quantity}</small></span>
            <b>{formatINR(Number(i.line_total))}</b>
          </li>
        ))}
      </ul>
      <dl className="totals">
        <div><dt>Subtotal</dt><dd>{formatINR(Number(order.subtotal))}</dd></div>
        {Number(order.discount_total) > 0 && <div className="disc"><dt>Discount {order.coupon_code && `(${order.coupon_code})`}</dt><dd>−{formatINR(Number(order.discount_total))}</dd></div>}
        {order.payment_method === 'cod' && Number(order.shipping_fee) > 0
          ? <><div><dt>Shipping</dt><dd>Free</dd></div><div><dt>Cash on Delivery fee</dt><dd>{formatINR(Number(order.shipping_fee))}</dd></div></>
          : <div><dt>Shipping</dt><dd>{Number(order.shipping_fee) > 0 ? formatINR(Number(order.shipping_fee)) : 'Free'}</dd></div>}
        <div className="grand"><dt>Total <small>(incl. taxes)</small></dt><dd>{formatINR(Number(order.grand_total))}</dd></div>
      </dl>
      <div className="order-cols">
        <div>
          <h3>Delivery address</h3>
          <p>{a.full_name}<br />{[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}<br />{a.city}, {a.state} {a.pincode}<br />+91 {a.phone}</p>
        </div>
        <div>
          <h3>Payment</h3>
          <p>{method}<br /><span className="muted">{paymentStatus ?? '—'}</span>{Number(payment?.refunded_amount) > 0 && <><br /><span className="muted">{formatINR(Number(payment.refunded_amount))} refunded</span></>}</p>
        </div>
      </div>
      <h3>Progress</h3>
      <ol className="timeline">
        {history.map((h) => (
          <li key={h.id}><strong>{STATUS_LABEL[h.to_status]}</strong><small>{when(h.created_at)}{h.note ? ` · ${h.note}` : ''}</small></li>
        ))}
      </ol>
    </div>
  );
}
