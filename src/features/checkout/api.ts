import { supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';

export type PaymentMethod = Database['public']['Enums']['payment_method'];

export interface QuoteLine {
  variant_id: string; name: string; sku: string; size: string; color: string; unit_price: number; quantity: number; available: number; image: string | null;
}
export interface QuoteIssue { variant_id: string; name: string; size: string; color: string; available: number }
export interface Quote {
  lines: QuoteLine[]; issues: QuoteIssue[];
  subtotal: number; discount: number; shipping: number; total: number;
  coupon_code: string | null; coupon_error: string | null; free_shipping_threshold: number; cod_enabled: boolean; online_enabled: boolean;
}

export async function fetchQuote(coupon: string | null): Promise<Quote> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.rpc('checkout_quote', { p_coupon: coupon ?? undefined });
  if (error) throw error;
  return data as unknown as Quote;
}

/** A problem the shopper can fix, as opposed to a technical failure. */
export class CheckoutProblem extends Error {
  constructor(message: string, readonly issues: QuoteIssue[] = []) { super(message); }
}

export async function placeOrder(args: { method: PaymentMethod; addressId: string; coupon: string | null; key: string; note: string }) {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.rpc('place_order', {
    p_address_id: args.addressId, p_payment_method: args.method, p_coupon: args.coupon ?? undefined,
    p_idempotency_key: args.key, p_note: args.note || undefined,
  });
  if (error) {
    if (error.message === 'CART_CHANGED') {
      let issues: QuoteIssue[] = [];
      try { issues = JSON.parse(error.details ?? '[]'); } catch { /* keep empty */ }
      throw new CheckoutProblem('Some items in your cart changed while you were checking out.', issues);
    }
    if (error.message === 'COUPON_INVALID') throw new CheckoutProblem(error.details || 'That discount code is not valid.');
    if (['22023', '28000', '42501'].includes(error.code ?? '')) throw new CheckoutProblem(error.message);
    throw error;
  }
  return data as unknown as { order_id: string; order_number: string; total: number };
}
