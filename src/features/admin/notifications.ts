import { supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';
import { FriendlyError } from './api';

export type Notice = Database['public']['Tables']['notifications']['Row'];
type NoticeData = { order_id?: string; order_number?: string; amount?: number | string; customer?: string; product_id?: string; refund_due?: boolean };

/** How often an open staff page checks for news. */
export const NOTICE_POLL_MS = 20_000;
const LIMIT = 30;

function client() {
  if (!supabase) throw new FriendlyError('Supabase is not configured.');
  return supabase;
}

/** The latest notifications for the signed-in staff member, and how many are unread in total. */
export async function listNotices(): Promise<{ items: Notice[]; unread: number }> {
  const db = client();
  const [list, count] = await Promise.all([
    db.from('notifications').select('*').order('created_at', { ascending: false }).limit(LIMIT),
    db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);
  if (list.error) throw list.error;
  if (count.error) throw count.error;
  return { items: list.data, unread: count.count ?? 0 };
}

export async function markNoticeRead(id: string) {
  const { error } = await client().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
  if (error) throw error;
}

/** Row security limits this to the signed-in person's own notifications. */
export async function markAllNoticesRead() {
  const { error } = await client().from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  if (error) throw error;
}

export const noticeData = (n: Pick<Notice, 'data'>): NoticeData =>
  n.data && typeof n.data === 'object' && !Array.isArray(n.data) ? (n.data as NoticeData) : {};

/** Where clicking a notification takes you. */
export function noticeLink(n: Pick<Notice, 'data'>): string | null {
  const d = noticeData(n);
  if (d.order_id) return `/admin/orders/${d.order_id}`;
  if (d.product_id) return `/admin/products/${d.product_id}`;
  return null;
}

/** Colour group for the little dot: good news, needs action, or just so you know. */
export function noticeTone(type: string): 'good' | 'warn' | 'info' {
  if (type === 'new_order') return 'good';
  if (type === 'payment_failed' || type === 'order_cancelled' || type === 'low_stock') return 'warn';
  return 'info';
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} day${s < 2 * 86400 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/**
 * How many unread notices arrived since this person last looked, ready to show: "5", or "30+" when more arrived
 * than the list holds. null when there are none. null lastSeen = first visit, so everything unread counts.
 */
export function missedCount(data: { items: Pick<Notice, 'created_at' | 'read_at'>[]; unread: number }, lastSeen: string | null): string | null {
  if (!lastSeen) return data.unread ? String(data.unread) : null;
  const since = Date.parse(lastSeen);
  const missed = data.items.filter((n) => !n.read_at && Date.parse(n.created_at) > since).length;
  if (!missed) return null;
  // Everything listed is new and more is unread beyond the list, so the exact number is not known.
  return missed === data.items.length && data.unread > missed ? `${missed}+` : String(missed);
}
