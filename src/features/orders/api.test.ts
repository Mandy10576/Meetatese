import { describe, expect, it, vi } from 'vitest';
vi.mock('../../lib/supabase/client', () => ({ supabase: null }));
const { isRefundDue, isRefundedUnsent, isUnpaidOnline, statusLabel } = await import('./api');

type Facts = Parameters<typeof statusLabel>[0];
const order = (status: Facts['status'], method: Facts['payment_method'], pay: string): Facts =>
  ({ status, payment_method: method, payments: [{ status: pay as Facts['payments'][0]['status'] }] });

describe('order labels', () => {
  it('an unpaid online order is "Awaiting payment" and must not be sent', () => {
    expect(isUnpaidOnline(order('pending', 'razorpay', 'pending'))).toBe(true);
    expect(statusLabel(order('pending', 'razorpay', 'pending'))).toBe('Awaiting payment');
  });
  it('a COD order is never "unpaid online"', () => expect(isUnpaidOnline(order('pending', 'cod', 'pending'))).toBe(false));
  it('a paid online order shows its normal status', () => expect(statusLabel(order('pending', 'razorpay', 'paid'))).toBe('Order placed'));
});

describe('refunded before it was sent', () => {
  it.each([
    ['new order, refunded', order('pending', 'razorpay', 'refunded'), true],
    ['being packed, refunded', order('processing', 'razorpay', 'refunded'), true],
    ['being packed, partly refunded', order('processing', 'razorpay', 'partially_refunded'), false],
    ['being packed, paid', order('processing', 'razorpay', 'paid'), false],
    ['already shipped, refunded', order('shipped', 'razorpay', 'refunded'), false],
    ['already cancelled, refunded', order('cancelled', 'razorpay', 'refunded'), false],
  ])('%s', (_, o, expected) => expect(isRefundedUnsent(o)).toBe(expected));
});

describe('refund due', () => {
  it.each([
    ['cancelled, paid online', order('cancelled', 'razorpay', 'paid'), true],
    ['returned, partly refunded', order('returned', 'razorpay', 'partially_refunded'), true],
    ['cancelled, already refunded', order('cancelled', 'razorpay', 'refunded'), false],
    ['cancelled COD', order('cancelled', 'cod', 'pending'), false],
    ['delivered, paid online', order('delivered', 'razorpay', 'paid'), false],
    ['cancelled before paying', order('cancelled', 'razorpay', 'cancelled'), false],
  ])('%s', (_, o, due) => expect(isRefundDue(o)).toBe(due));
});
