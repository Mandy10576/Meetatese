import { describe, expect, it } from 'vitest';
import { couponSchema, settingsSchema } from './shop';

const coupon = (over: Record<string, unknown> = {}) => couponSchema.safeParse({
  code: ' welcome5 ', description: '', discountType: 'percentage', discountValue: '5', minOrderAmount: '0',
  maxDiscount: '', endsAt: '', usageLimit: '', perUserLimit: '1', isActive: true, ...over,
});

describe('coupon form', () => {
  it('accepts a normal code and makes it upper case', () => {
    const r = coupon();
    expect(r.success && r.data.code).toBe('WELCOME5');
    expect(r.success && r.data.maxDiscount).toBeUndefined();
  });
  it.each([
    ['percentage over 100', { discountValue: '101' }],
    ['zero discount', { discountValue: '0' }],
    ['negative minimum order', { minOrderAmount: '-1' }],
    ['code with spaces', { code: 'TRY 10' }],
    ['code too short', { code: 'AB' }],
    ['per-user limit 0', { perUserLimit: '0' }],
    ['fractional usage limit', { usageLimit: '1.5' }],
  ])('refuses %s', (_, over) => expect(coupon(over).success).toBe(false));
  it('allows a fixed discount above 100 rupees', () => expect(coupon({ discountType: 'fixed', discountValue: '250' }).success).toBe(true));
});

describe('shop settings form', () => {
  const s = (over: Record<string, unknown> = {}) => settingsSchema.safeParse({ freeShippingThreshold: '2999', shippingFee: '99', codEnabled: true, onlineEnabled: false, ...over });
  it('accepts the current settings', () => expect(s().success).toBe(true));
  it('refuses a negative delivery charge', () => expect(s({ shippingFee: '-5' }).success).toBe(false));
  it('refuses text instead of a number', () => expect(s({ shippingFee: 'abc' }).success).toBe(false));
});
