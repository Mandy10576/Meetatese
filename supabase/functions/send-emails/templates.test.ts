import { describe, expect, it } from 'vitest';
import { type Kind, type Order, render, rupees } from './templates';

const base: Order = {
  id: '1', number: 'MAE-001001', status: 'pending', method: 'cod', placed_at: '2026-12-14T05:00:00Z', email: 'rohan@example.com',
  subtotal: 2625, discount: 0, coupon: null, shipping: 150, total: 2775,
  address: { full_name: 'Rohan <b>Mehta</b>', line1: '12 Lake View', line2: null, landmark: null, city: 'Surat', state: 'Gujarat', pincode: '395007', phone: '9824012345' },
  note: '<script>alert(1)</script>', cancel_reason: null,
  items: [{ name: 'Olive "Green" Shirt', size: 'M', color: 'Olive', quantity: 1, unit_price: 2625, line_total: 2625 }],
  payment: { status: 'pending', amount: 2775, refunded: 0, payment_id: null }, shipment: null,
};
const KINDS: Kind[] = ['order_placed', 'order_shipped', 'order_delivered', 'order_cancelled', 'refund_processed', 'shop_new_order'];

describe('rupees', () => {
  it.each([[2625, '₹2,625'], [7087.5, '₹7,087.50'], [0, '₹0'], [123456, '₹1,23,456']])('%s → %s', (n, s) => expect(rupees(n)).toBe(s));
});

describe('order emails', () => {
  it.each(KINDS)('%s has a subject with the order number and no raw HTML from the customer', (kind) => {
    const e = render(kind, base, { amount: 2775, total_refunded: 2775, late_payment: false });
    expect(e.subject).toContain('MAE-001001');
    expect(e.html).not.toContain('<script>');
    expect(e.html).not.toContain('<b>Mehta</b>');
    expect(e.text.length).toBeGreaterThan(20);
  });
  it('only links tracking pages that use https', () => {
    const shipped = (url: string) => render('order_shipped', { ...base, status: 'shipped', shipment: { courier: 'Delhivery', awb: '123', tracking_url: url, eta: null } }, {}).html;
    expect(shipped('https://track.example/123')).toContain('https://track.example/123');
    expect(shipped('javascript:alert(1)')).not.toContain('javascript:');
  });
  it('shows the Cash on Delivery fee on COD orders, and free shipping on prepaid ones', () => {
    const cod = render('order_placed', base, {}).html;
    expect(cod).toContain('Cash on Delivery fee');
    expect(cod).toContain('₹150');
    const paid = render('order_placed', { ...base, method: 'razorpay', shipping: 0, total: 2625 }, {}).html;
    expect(paid).not.toContain('Cash on Delivery fee');
    expect(paid).toContain('Free');
  });
  it('the shop alert replies to the customer', () => expect(render('shop_new_order', base, {}).replyTo).toBe('rohan@example.com'));
});
