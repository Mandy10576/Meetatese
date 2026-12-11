import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listOrders } from '../../features/admin/api';
import { isRefundDue, isUnpaidOnline, statusLabel } from '../../features/orders/api';
import { Loading } from '../../components/admin/common';
import { formatINR } from '../../data/products.js';
import { Link } from '../../router.jsx';

const FILTERS: Array<[string, string]> = [['', 'All'], ['pending', 'New'], ['unpaid', 'Awaiting payment'], ['refund', 'Refund due'], ['confirmed', 'Confirmed'], ['processing', 'Packing'], ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];

export default function Orders() {
  const query = useQuery({ queryKey: ['admin', 'orders'], queryFn: listOrders });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const shown = (query.data ?? []).filter((o) => {
    const name = (o.shipping_address as { full_name?: string } | null)?.full_name ?? '';
    // Unpaid online orders are kept apart, so nobody packs an order without the money.
    const matches = status === 'unpaid' ? isUnpaidOnline(o)
      : status === 'refund' ? isRefundDue(o)
      : !status || (o.status === status && !isUnpaidOnline(o));
    return matches && `${o.order_number} ${name}`.toLowerCase().includes(search.trim().toLowerCase());
  });

  return (
    <>
      <div className="admin-head"><h1 className="serif">Orders</h1></div>
      <div className="admin-filters">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by order number or name" aria-label="Search orders" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          {FILTERS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      <Loading query={query}>
        {shown.length === 0 ? <p className="muted">{query.data?.length ? 'No orders match.' : 'No orders yet.'}</p> : (
          <ul className="rows">
            {shown.map((o) => {
              const name = (o.shipping_address as { full_name?: string } | null)?.full_name ?? 'Customer';
              const paid = o.payments[0]?.status === 'paid';
              return (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`}>
                    <span>
                      <strong>{o.order_number} · {name}</strong>
                      <small>{new Date(o.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} · {o.order_items.reduce((n, i) => n + i.quantity, 0)} items · {o.payment_method === 'cod' ? (paid ? 'COD collected' : 'COD') : paid ? 'Paid online' : 'Online'}</small>
                    </span>
                    <b>{formatINR(Number(o.grand_total))}</b>
                    <span className={`pill-status ${o.status === 'delivered' ? 'live' : o.status === 'pending' || isRefundDue(o) ? 'warn' : ''}`}>{isRefundDue(o) ? 'Refund due' : statusLabel(o)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Loading>
    </>
  );
}
