import { describe, expect, it, vi } from 'vitest';
vi.mock('../../lib/supabase/client', () => ({ supabase: null }));
const { noticeLink, noticeTone, timeAgo } = await import('./notifications');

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
