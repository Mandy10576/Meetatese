import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../Icons.jsx';
import { navigate } from '../../router.jsx';
import { formatINR } from '../../data/products.js';
import {
  NOTICE_POLL_MS, listNotices, markAllNoticesRead, markNoticeRead, missedCount, noticeData, noticeLink, noticeTone, timeAgo, type Notice,
} from '../../features/admin/notifications';

const POP_MS = 10_000;
const MAX_POPS = 3;

// The newest notice this person has had on screen, kept in this browser. Storage can be blocked, so failures are ignored.
const seenKey = (userId: string) => `mae-notices-seen:${userId}`;
const readSeen = (userId: string) => { try { return localStorage.getItem(seenKey(userId)); } catch { return null; } };
const saveSeen = (userId: string, at: string) => { try { localStorage.setItem(seenKey(userId), at); } catch { /* ignore */ } };

/** False while the browser tab is in the background. */
function useTabVisible() {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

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
export default function NotificationCenter({ path, userId }: { path: string; userId: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'notices', userId], queryFn: listNotices, refetchInterval: NOTICE_POLL_MS, refetchIntervalInBackground: true, refetchOnWindowFocus: true });
  const [open, setOpen] = useState(false);
  const [pops, setPops] = useState<Notice[]>([]);
  const [missed, setMissed] = useState<{ count: string; returning: boolean } | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const visible = useTabVisible();
  const box = useRef<HTMLDivElement>(null);
  const unread = q.data?.unread ?? 0;

  // On opening: one summary of what was missed. After that: a pop-up for each new arrival.
  useEffect(() => {
    if (!q.data) return;
    if (!seen.current) {
      seen.current = new Set(q.data.items.map((n) => n.id));
      const last = readSeen(userId);
      const count = missedCount(q.data, last);
      if (count) setMissed({ count, returning: last !== null });
      return;
    }
    const fresh = q.data.items.filter((n) => !seen.current!.has(n.id) && !n.read_at);
    q.data.items.forEach((n) => seen.current!.add(n.id));
    if (!fresh.length) return;
    setPops((p) => [...fresh, ...p].slice(0, MAX_POPS));
    // Lists and counts on the open page catch up straight away.
    qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
    qc.invalidateQueries({ queryKey: ['admin', 'low-stock'] });
  }, [q.data, qc, userId]);

  // Runs after the effect above, so the summary is worked out before this visit is recorded.
  useEffect(() => {
    const newest = q.data?.items[0]?.created_at;
    if (visible && newest) saveSeen(userId, newest);
  }, [q.data, visible, userId]);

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

  const closeMissed = useCallback(() => setMissed(null), []);
  const clearPops = () => { setPops([]); setMissed(null); };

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
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={() => { clearPops(); setOpen((o) => !o); }}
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
        {pops.map((n) => (
          <Pop key={n.id} id={n.id} tone={noticeTone(n.type)} title={n.title} line={noticeLine(n)} running={visible} onOpen={() => openNotice(n)} onClose={dismiss} />
        ))}
        {missed && (
          <Pop
            id="missed" tone="info" running={visible}
            title={`You have ${missed.count} new notification${missed.count === '1' ? '' : 's'}`}
            line={missed.returning ? 'Since your last visit. Click to see.' : 'Click to see.'}
            onOpen={() => { clearPops(); setOpen(true); }} onClose={closeMissed}
          />
        )}
      </div>
    </>
  );
}

type PopProps = { id: string; tone: string; title: string; line: string; running: boolean; onOpen: () => void; onClose: (id: string) => void };

/** Hides itself after a while, but waits while the mouse is on it or the tab is in the background. */
function Pop({ id, tone, title, line, running, onOpen, onClose }: PopProps) {
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || !running) return;
    const t = setTimeout(() => onClose(id), POP_MS);
    return () => clearTimeout(t);
  }, [hold, running, id, onClose]);

  return (
    <div className={`notice-pop ${tone}`} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <button type="button" className="notice-pop-body" onClick={onOpen}>
        <b>{title}</b>
        {line && <span>{line}</span>}
      </button>
      <button type="button" className="icon-btn notice-pop-x" aria-label="Dismiss" onClick={() => onClose(id)}><Icon name="close" size={16} /></button>
    </div>
  );
}
