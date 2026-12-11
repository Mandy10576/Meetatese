import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { cancelUnpaidOrder, payOnline, syncPayment } from '../checkout/online';
import { Alert } from '../auth/ui';
import { formatINR } from '../../data/products.js';
import { addressOf } from './api';
import type { FullOrder } from './OrderView';

const CHECKS = 6;
const GAP_MS = 4000;

/**
 * Shown on an online order that is not paid yet: finish paying, or give up.
 * `justPaid` means the customer has come from the payment window and we are waiting for the result.
 */
export function UnpaidOrder({ order, justPaid, onChange }: { order: FullOrder; justPaid: boolean; onChange: (event: 'paid' | 'updated') => Promise<unknown> }) {
  const { user, profile } = useAuth();
  const cart = useCart();
  const [checking, setChecking] = useState(justPaid);
  const [checkedOnce, setCheckedOnce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;

  // The payment may have gone through after the window was closed, so ask before showing "Pay now".
  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    const check = async (left: number) => {
      const status = await syncPayment(order.id).catch(() => 'pending');
      if (stopped) return;
      if (status !== 'pending') { await changed.current(status === 'paid' ? 'paid' : 'updated'); return; }
      if (left > 1) timer = window.setTimeout(() => void check(left - 1), GAP_MS);
      else { setChecking(false); setCheckedOnce(true); }
    };
    void check(justPaid ? CHECKS : 1);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [order.id, justPaid]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); }
    setBusy(false);
  };

  const pay = () => run(async () => {
    const a = addressOf(order);
    const result = await payOnline(order.id, { name: profile?.full_name || a.full_name, email: user?.email ?? '', phone: a.phone });
    if (result === 'checking') await syncPayment(order.id).catch(() => null);
    await onChange(result === 'paid' ? 'paid' : 'updated');
  });

  const cancel = () => run(async () => {
    if (!window.confirm('Cancel this order and put the items back in your cart?')) return;
    const cancelled = await cancelUnpaidOrder(order.id);
    await onChange(cancelled ? 'updated' : 'paid');
    if (cancelled) { cart.reloadCart(); cart.setOpen(true); }
  });

  if (checking) {
    return <div className="unpaid" role="status"><span className="spinner" /><p>We are confirming your payment. This usually takes a few seconds. Please keep this page open.</p></div>;
  }

  const until = order.payments[0]?.expires_at ? new Date(order.payments[0].expires_at) : null;
  const expired = until !== null && until.getTime() < Date.now();
  return (
    <div className="unpaid">
      <h2 className="serif">Payment not completed</h2>
      {expired ? (
        <p>The time to pay has run out. This order will be cancelled in a few minutes and your items go back to your cart.</p>
      ) : (
        <p>Your order is not confirmed yet. {until && <>We are holding your items until <strong>{until.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</strong>.</>}</p>
      )}
      {justPaid && checkedOnce && <p className="muted small">If money has left your account, please do not pay again. Banks sometimes take a little longer, and we update this order as soon as they confirm.</p>}
      {error && <Alert kind="err">{error}</Alert>}
      <div className="form-actions">
        {!expired && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void pay()}>{busy ? 'Please wait…' : `Pay ${formatINR(Number(order.grand_total))} now`}</button>}
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void cancel()}>Cancel and return items to cart</button>
      </div>
    </div>
  );
}
