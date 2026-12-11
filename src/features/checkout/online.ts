import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase/client';
import { BRAND } from '../../lib/seo';
import { CheckoutProblem } from './api';

// Talks to the `payments` server function. The server decides amounts and results;
// this file only opens Razorpay's payment window and passes messages along.

interface StartReply { payment_status: string; key_id: string; razorpay_order_id: string; amount: number; order_number: string; seconds_left: number }
interface RazorpaySuccess { razorpay_payment_id: string; razorpay_signature: string }
interface RazorpayWindow { open(): void }
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayWindow }
}

async function call<T>(action: 'start' | 'verify' | 'sync' | 'cancel', orderId: string, extra: object = {}): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.functions.invoke('payments', { body: { action, order_id: orderId, ...extra } });
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null);
    throw new CheckoutProblem(body?.error ?? 'The payment service is not responding. Please try again in a moment.');
  }
  if (error) throw new CheckoutProblem('We could not reach the payment service. Check your internet connection and try again.');
  return data as T;
}

let script: Promise<void> | null = null;
/** Razorpay's own script, loaded only when someone pays. They require it to come from their site. */
function loadRazorpay() {
  script ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://checkout.razorpay.com/v1/checkout.js';
    tag.onload = () => resolve();
    tag.onerror = () => {
      script = null;
      tag.remove();
      reject(new CheckoutProblem('The payment window could not be opened. Check your internet connection and try again.'));
    };
    document.head.append(tag);
  });
  return script;
}

export interface Customer { name: string; email: string; phone: string }

/** Opens the payment window for an order. Resolves when it is paid for, or closed. */
export async function payOnline(orderId: string, customer: Customer): Promise<'paid' | 'closed' | 'checking'> {
  const [start] = await Promise.all([call<StartReply>('start', orderId), loadRazorpay()]);
  if (start.payment_status !== 'pending') return start.payment_status === 'paid' ? 'paid' : 'closed';

  const success = await new Promise<RazorpaySuccess | null>((resolve) => {
    new window.Razorpay!({
      key: start.key_id,
      order_id: start.razorpay_order_id,
      amount: start.amount,
      currency: 'INR',
      name: BRAND,
      description: `Order ${start.order_number}`,
      prefill: { name: customer.name, email: customer.email, contact: customer.phone && `+91${customer.phone}` },
      theme: { color: '#1A2036' },
      timeout: Math.max(start.seconds_left - 30, 30), // closes before the order expires
      handler: resolve,
      modal: { confirm_close: true, ondismiss: () => resolve(null) },
    }).open();
  });
  if (!success) return 'closed';

  try {
    const { payment_status } = await call<{ payment_status: string }>('verify', orderId, {
      razorpay_payment_id: success.razorpay_payment_id, razorpay_signature: success.razorpay_signature,
    });
    return payment_status === 'paid' ? 'paid' : 'checking';
  } catch {
    return 'checking'; // the money has left; the order page keeps asking the server
  }
}

/** Asks the server to check with Razorpay. Returns the payment status. */
export const syncPayment = async (orderId: string) => (await call<{ payment_status: string }>('sync', orderId)).payment_status;

/** Drops an unpaid order and puts its items back in the cart. False when it had been paid after all. */
export const cancelUnpaidOrder = async (orderId: string) => (await call<{ cancelled: boolean }>('cancel', orderId)).cancelled;
