import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/AuthContext';
import { useCart } from '../features/cart/CartContext';
import { CheckoutProblem, fetchQuote, placeOrder } from '../features/checkout/api';
import { listAddresses, saveAddress } from '../features/addresses/api';
import { AddressForm } from '../features/addresses/AddressForm';
import { imageUrl } from '../features/catalog/api';
import { Alert } from '../features/auth/ui';
import type { AddressValues } from '../validations/address';
import { formatINR } from '../data/products.js';
import { Link } from '../router.jsx';
import { redirect } from '../routes/navigation';

export default function Checkout() {
  const { user, profile } = useAuth();
  const cart = useCart();
  const queries = useQueryClient();
  const userId = user!.id;
  const [addressId, setAddressId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeMessage, setCodeMessage] = useState<{ ok: boolean; msg: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState<CheckoutProblem | string | null>(null);
  // One key per visit, so a double click can never create two orders.
  const key = useRef(crypto.randomUUID());

  const addresses = useQuery({ queryKey: ['addresses', userId], queryFn: () => listAddresses(userId) });
  const quote = useQuery({
    queryKey: ['quote', cart.code, cart.version],
    queryFn: () => fetchQuote(cart.code),
    enabled: cart.ready,
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    if (addressId || !addresses.data?.length) return;
    setAddressId((addresses.data.find((a) => a.is_default) ?? addresses.data[0]).id);
  }, [addresses.data, addressId]);

  const data = quote.data;
  const empty = cart.ready && data !== undefined && data.lines.length === 0;
  const blocked = (data?.issues.length ?? 0) > 0;

  const saveNew = async (values: AddressValues) => {
    await saveAddress(userId, values);
    const fresh = await listAddresses(userId);
    await queries.invalidateQueries({ queryKey: ['addresses', userId] });
    const created = fresh.find((a) => a.is_default) ?? fresh[0];
    if (created) setAddressId(created.id);
    setAdding(false);
  };

  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await cart.applyCode(codeInput);
    setCodeMessage(result);
    if (result.ok) setCodeInput('');
  };

  const place = async () => {
    if (!addressId || placing) return;
    setPlacing(true);
    setProblem(null);
    try {
      const order = await placeOrder({ addressId, coupon: cart.code, key: key.current, note });
      cart.clearCode();
      cart.reloadCart();
      await queries.invalidateQueries({ queryKey: ['my-orders'] });
      redirect(`/account/orders/${order.order_id}?placed=1`);
    } catch (error) {
      if (error instanceof CheckoutProblem) {
        setProblem(error);
        if (error.issues.length) { cart.reloadCart(); void quote.refetch(); }
      } else {
        setProblem('Your order could not be placed. Nothing was charged. Please try again.');
      }
      setPlacing(false);
    }
  };

  if (empty) {
    return (
      <div className="wrap empty center">
        <p className="serif">Your cart is empty.</p>
        <Link to="/shop" className="btn btn-primary">Browse the collection</Link>
      </div>
    );
  }

  return (
    <div className="wrap checkout">
      <header className="page-head"><h1 className="serif">Checkout</h1></header>
      {data === undefined && !quote.isError && <span className="spinner address-spinner" role="status" aria-label="Loading checkout" />}
      {quote.isError && (
        <div className="empty center">
          <Alert kind="err">We could not load your checkout. Please try again.</Alert>
          <button className="btn btn-outline" onClick={() => void quote.refetch()}>Try again</button>
        </div>
      )}

      {data && (
        <div className="checkout-grid">
          <div className="checkout-main">
            {(data.issues.length > 0 || (problem instanceof CheckoutProblem && problem.issues.length > 0)) && (
              <Alert kind="err">
                Please update your cart before ordering:
                <ul className="plain">
                  {data.issues.map((i) => (
                    <li key={i.variant_id}>{i.name} ({i.color}, {i.size}) {i.available > 0 ? `— only ${i.available} left` : 'is no longer available'}</li>
                  ))}
                </ul>
                <button type="button" className="link-btn" onClick={() => cart.setOpen(true)}>Edit my cart</button>
              </Alert>
            )}
            {problem && !(problem instanceof CheckoutProblem && problem.issues.length) && (
              <Alert kind="err">{typeof problem === 'string' ? problem : problem.message}</Alert>
            )}

            <section className="panel">
              <h2 className="serif">Delivery address</h2>
              {addresses.isPending && <span className="spinner address-spinner" role="status" aria-label="Loading addresses" />}
              {addresses.isError && <Alert kind="err">Your addresses could not be loaded.</Alert>}
              {adding || addresses.data?.length === 0 ? (
                <AddressForm
                  mustBeDefault={addresses.data?.length === 0}
                  defaultName={profile?.full_name ?? ''} defaultPhone={profile?.phone ?? ''}
                  onSave={saveNew} onCancel={() => setAdding(false)}
                />
              ) : (
                <>
                  <ul className="choice-list" role="radiogroup" aria-label="Delivery address">
                    {addresses.data?.map((a) => (
                      <li key={a.id}>
                        <label className={addressId === a.id ? 'on' : ''}>
                          <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                          <span>
                            <strong>{a.full_name}</strong>
                            {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}<br />{a.city}, {a.state} {a.pincode} · +91 {a.phone}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="link-btn" onClick={() => setAdding(true)}>+ Add a new address</button>
                </>
              )}
            </section>

            <section className="panel">
              <h2 className="serif">Payment</h2>
              <ul className="choice-list">
                <li>
                  <label className={data.cod_enabled ? 'on' : 'off'}>
                    <input type="radio" name="payment" checked={data.cod_enabled} disabled={!data.cod_enabled} readOnly />
                    <span><strong>Cash on Delivery</strong>{data.cod_enabled ? 'Pay the courier when your order arrives.' : 'Not available right now.'}</span>
                  </label>
                </li>
                <li>
                  <label className="off">
                    <input type="radio" name="payment" disabled />
                    <span><strong>UPI, cards and netbanking</strong>Coming soon.</span>
                  </label>
                </li>
              </ul>
              <label className="note-field">
                <span>Order note (optional)</span>
                <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
            </section>
          </div>

          <aside className="panel summary" aria-label="Order summary">
            <h2 className="serif">Your order</h2>
            <ul className="order-items">
              {data.lines.map((l) => (
                <li key={l.variant_id}>
                  <span className="thumb">{l.image && <img src={imageUrl(l.image)} alt="" loading="lazy" />}</span>
                  <span><strong>{l.name}</strong><small>{l.color} · {l.size} · Qty {l.quantity}</small></span>
                  <b>{formatINR(l.unit_price * l.quantity)}</b>
                </li>
              ))}
            </ul>
            <form className="code-form" onSubmit={(e) => void apply(e)}>
              <input value={codeInput} onChange={(e) => { setCodeInput(e.target.value); setCodeMessage(null); }} placeholder="Discount code" aria-label="Discount code" />
              <button type="submit" className="btn btn-outline">Apply</button>
            </form>
            {codeMessage && <p className={`form-msg ${codeMessage.ok ? 'ok' : 'err'}`}>{codeMessage.msg}</p>}
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{formatINR(data.subtotal)}</dd></div>
              {data.discount > 0 && <div className="disc"><dt>Discount ({data.coupon_code}) <button type="button" className="link-btn" onClick={cart.clearCode}>remove</button></dt><dd>−{formatINR(data.discount)}</dd></div>}
              <div><dt>Shipping</dt><dd>{data.shipping > 0 ? formatINR(data.shipping) : 'Free'}</dd></div>
              <div className="grand"><dt>Total <small>(incl. taxes)</small></dt><dd>{formatINR(data.total)}</dd></div>
            </dl>
            {data.shipping > 0 && <p className="muted small">Free shipping on orders of {formatINR(data.free_shipping_threshold)} or more.</p>}
            <button type="button" className="btn btn-primary btn-block btn-lg" disabled={!addressId || blocked || placing || !data.cod_enabled || adding} onClick={() => void place()}>
              {placing ? 'Placing your order…' : `Place order · ${formatINR(data.total)}`}
            </button>
            {!addressId && <p className="muted small">Choose a delivery address to continue.</p>}
            <p className="secure">You pay only when the order arrives.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
