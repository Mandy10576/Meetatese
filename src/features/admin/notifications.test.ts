import { describe, expect, it, vi } from 'vitest';
vi.mock('../../lib/supabase/client', () => ({ supabase: null }));
const { missedCount, noticeLink, noticeTone, timeAgo } = await import('./notifications');

describe('noticeLink', () => {
  it('opens the order for order news', () => {
    expect(noticeLink({ data: { order_id: 'abc', product_id: 'p1' } })).toBe('/admin/orders/abc');
  });
  it('opens the product for low stock and reviews', () => {
    expect(noticeLink({ data: { product_id: 'p1' } })).toBe('/admin/products/p1');
  });
  it('goes nowhere when there is nothing to open', () => {
    expect(noticeLink({ data: {} })).toBeNull();
    expect(noticeLink({ data: null })).toBeNull();
    expect(noticeLink({ data: [1, 2] })).toBeNull();
  });
});

describe('noticeTone', () => {
  it('groups news by how urgent it is', () => {
    expect(noticeTone('new_order')).toBe('good');
    expect(noticeTone('payment_failed')).toBe('warn');
    expect(noticeTone('order_cancelled')).toBe('warn');
    expect(noticeTone('low_stock')).toBe('warn');
    expect(noticeTone('refund')).toBe('info');
    expect(noticeTone('review')).toBe('info');
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const ago = (s: number) => timeAgo(new Date(now - s * 1000).toISOString(), now);
  it('reads naturally', () => {
    expect(ago(20)).toBe('just now');
    expect(ago(5 * 60)).toBe('5 min ago');
    expect(ago(3 * 3600)).toBe('3 h ago');
    expect(ago(30 * 3600)).toBe('1 day ago');
    expect(ago(3 * 86400)).toBe('3 days ago');
    expect(ago(10 * 86400)).toBe('5 Dec');
  });
  it('never shows a time in the future', () => {
    expect(ago(-60)).toBe('just now');
  });
});

describe('missedCount', () => {
  const at = (h: number, read = false) => ({ created_at: `2026-12-15T${String(h).padStart(2, '0')}:00:00Z`, read_at: read ? '2026-12-15T23:00:00Z' : null });
  it('counts everything unread on the first visit', () => {
    expect(missedCount({ items: [at(12), at(10), at(8, true)], unread: 2 }, null)).toBe('2');
  });
  it('counts only unread notices newer than the last visit', () => {
    expect(missedCount({ items: [at(12), at(11, true), at(10), at(8)], unread: 3 }, at(9).created_at)).toBe('2');
    expect(missedCount({ items: [at(12), at(10)], unread: 2 }, at(12).created_at)).toBeNull();
  });
  it('does not claim an exact number when more arrived than the list holds', () => {
    expect(missedCount({ items: [at(12), at(11)], unread: 45 }, at(9).created_at)).toBe('2+');
  });
  it('is null when there is nothing', () => {
    expect(missedCount({ items: [], unread: 0 }, at(9).created_at)).toBeNull();
    expect(missedCount({ items: [], unread: 0 }, null)).toBeNull();
  });
});
