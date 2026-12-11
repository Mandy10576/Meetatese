// Shared by the two payment functions. Secrets are read here and never leave the server.
const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

export const keyId = () => env('RAZORPAY_KEY_ID');

// ---------------------------------------------------------------- Razorpay API
export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  amount: number; // paise
  amount_refunded: number; // paise, total so far
  currency: string;
  error_description: string | null;
}

export class RazorpayError extends Error {}

export async function razorpay<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Basic ${btoa(`${keyId()}:${env('RAZORPAY_KEY_SECRET')}`)}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new RazorpayError(data?.error?.description ?? `Razorpay replied ${response.status}`);
  return data as T;
}

// ---------------------------------------------------------------- database
/** Calls a database function with full rights. Those functions hold all the rules. */
export async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${name} failed: ${response.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : null) as T;
}

// ---------------------------------------------------------------- signatures
/** Checks a Razorpay HMAC-SHA256 signature without leaking timing. */
export async function validSignature(message: string, signature: string, secretName: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(env(secretName)), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(signature.match(/../g)!, (pair) => parseInt(pair, 16));
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(message));
}

// ---------------------------------------------------------------- settling a payment
/**
 * Brings our records in line with one payment as Razorpay reports it. Safe to repeat.
 * Money for an order that can no longer go ahead is sent straight back.
 */
export async function settle(payment: RazorpayPayment): Promise<'paid' | 'refunded' | 'not_paid'> {
  if (!payment.order_id) return 'not_paid';
  let current = payment;
  if (current.status === 'authorized') {
    try {
      current = await razorpay<RazorpayPayment>(`/payments/${payment.id}/capture`, { amount: payment.amount, currency: payment.currency });
    } catch {
      current = await razorpay<RazorpayPayment>(`/payments/${payment.id}`); // captured by itself in the meantime
    }
  }
  if (current.status !== 'captured' && current.status !== 'refunded') return 'not_paid';

  const result = await rpc<string>('record_razorpay_payment', {
    p_razorpay_order_id: payment.order_id, p_payment_id: current.id, p_amount_paise: current.amount, p_currency: current.currency,
  });
  if (result === 'amount_mismatch') throw new Error(`Payment ${current.id} does not match the order total`);
  if (result === 'unknown_order') return 'not_paid'; // not from this shop, e.g. a payment link made in Razorpay

  if (result === 'refund') {
    if (current.status !== 'refunded') {
      try {
        await razorpay(`/payments/${current.id}/refund`, { amount: current.amount - current.amount_refunded, notes: { reason: 'Order was no longer available' } });
      } catch (error) {
        // Another call may have refunded it already; anything else is a real failure.
        const fresh = await razorpay<RazorpayPayment>(`/payments/${current.id}`);
        if (fresh.amount_refunded < fresh.amount) throw error;
      }
    }
    await rpc('record_razorpay_refund', { p_payment_id: current.id, p_refunded_paise: current.amount });
    return 'refunded';
  }
  if (current.amount_refunded > 0) {
    await rpc('record_razorpay_refund', { p_payment_id: current.id, p_refunded_paise: current.amount_refunded });
  }
  return 'paid';
}
