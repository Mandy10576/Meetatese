import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../Icons.jsx';
import { navigate } from '../../router.jsx';
import { formatINR } from '../../data/products.js';
import {
  NOTICE_POLL_MS, listNotices, markAllNoticesRead, markNoticeRead, noticeData, noticeLink, noticeTone, timeAgo, type Notice,
} from '../../features/admin/notifications';

const POP_MS = 10_000;
const MAX_POPS = 3;

/** One short line under the title: amount, how it was paid, who. */
function noticeLine(n: Notice): string {
  const d = noticeData(n);
  const money = d.amount != null ? formatINR(Number(d.amount)) : null;
  const parts =
    n.type === 'new_order' ? [money, n.body, d.customer]
    : n.type === 'refund' || n.type === 'order_cancelled' ? [money, n.body]
    : n.type === 'payment_failed' ? [d.customer, n.body]
    : [n.body];
  return parts.filter(Boolean).join(' · ');
}

/** The bell in the staff bar, its list, and pop-ups for anything new while a staff page is open. */
export default function NotificationCenter({ path }: { path: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'notices'], queryFn: listNotices, refetchInterval: NOTICE_POLL_MS, refetchOnWindowFocus: true });
  const [open, setOpen] = useState(false);
  const [pops, setPops] = useState<Notice[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const unread = q.data?.unread ?? 0;

  // Pop up only what arrives after the page opened; older news waits behind the bell.
  useEffect(() => {
    if (!q.data) return;
    if (!seen.current) {
      seen.current = new Set(q.data.items.map((n) => n.id));
      return;
    }
    const fresh = q.data.items.filter((n) => !seen.current!.has(n.id) && !n.read_at);
    q.data.items.forEach((n) => seen.current!.add(n.id));
    if (!fresh.length) return;
    setPops((p) => [...fresh, ...p].slice(0, MAX_POPS));
    // Lists and counts on the open page catch up straight away.
    qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
    qc.invalidateQueries({ queryKey: ['admin', 'low-stock'] });
  }, [q.data, qc]);

  // "(2) …" in the browser tab, so news shows even when this tab is in the background.
  useEffect(() => {
    const t = setTimeout(() => {
      const base = document.title.replace(/^\(\d+\+?\) /, '');
      document.title = unread ? `(${unread > 99 ? '99+' : unread}) ${base}` : base;
    }, 0);
    return () => clearTimeout(t);
  }, [unread, path]);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ['admin', 'notices'] }), [qc]);
  const dismiss = useCallback((id: string) => setPops((p) => p.filter((n) => n.id !== id)), []);

  const openNotice = async (n: Notice) => {
    dismiss(n.id);
    setOpen(false);
    const to = noticeLink(n);
    if (to) navigate(to);
    if (!n.read_at) {
      try { await markNoticeRead(n.id); } finally { refresh(); }
    }
  };
  const readAll = async () => {
    try { await markAllNoticesRead(); } finally { refresh(); }
  };

  return (
    <>
      <div className="notice-center" ref={box}>
        <button
          type="button" className="icon-btn notice-bell" aria-haspopup="true" aria-expanded={open}
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={() => { setPops([]); setOpen((o) => !o); }}
        >
          <Icon name="bell" size={22} />
          {unread > 0 && <span className="notice-count" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
        </button>

        {open && (
          <div className="notice-panel" role="dialog" aria-label="Notifications">
            <div className="notice-head">
              <strong>Notifications</strong>
              {unread > 0 && <button type="button" className="link-btn" onClick={readAll}>Mark all as read</button>}
            </div>
            {q.isError ? (
              <p className="notice-empty">Could not load notifications. <button type="button" className="link-btn" onClick={refresh}>Try again</button></p>
            ) : !q.data ? (
              <p className="notice-empty">Loading…</p>
            ) : q.data.items.length === 0 ? (
              <p className="notice-empty">Nothing yet. New orders, refunds, cancellations and low stock will show up here.</p>
            ) : (
              <ul className="notice-list">
                {q.data.items.map((n) => (
                  <li key={n.id}>
                    <button type="button" className={`notice-item${n.read_at ? '' : ' unread'}`} onClick={() => openNotice(n)}>
                      <span className={`notice-dot ${noticeTone(n.type)}`} aria-hidden="true" />
                      <span className="notice-text">
                        <b>{n.title}</b>
                        {noticeLine(n) && <span>{noticeLine(n)}</span>}
                        <small>{timeAgo(n.created_at)}{n.read_at ? '' : ' · New'}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="notice-pops" role="status" aria-live="polite">
        {pops.map((n) => <Pop key={n.id} n={n} onOpen={() => openNotice(n)} onClose={() => dismiss(n.id)} />)}
      </div>
    </>
  );
}

function Pop({ n, onOpen, onClose }: { n: Notice; onOpen: () => void; onClose: () => void }) {
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(onClose, POP_MS);
    return () => clearTimeout(t);
  }, [hold, onClose]);

  return (
    <div className={`notice-pop ${noticeTone(n.type)}`} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <button type="button" className="notice-pop-body" onClick={onOpen}>
        <b>{n.title}</b>
        {noticeLine(n) && <span>{noticeLine(n)}</span>}
      </button>
      <button type="button" className="icon-btn notice-pop-x" aria-label="Dismiss" onClick={onClose}><Icon name="close" size={16} /></button>
    </div>
  );
}
