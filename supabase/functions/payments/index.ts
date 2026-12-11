// Called by the website while a signed-in customer pays for their own order.
//   start   open (or reopen) the Razorpay order; the amount comes from the database
//   verify  check the payment the browser reports, then record it
//   sync    ask Razorpay what happened, e.g. when the customer closed the page
//   cancel  give up on an unpaid order and return the items to the cart
import { keyId, razorpay, type RazorpayPayment, rpc, settle, validSignature } from '../_shared/razorpay.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** A message the customer may see. */
class Refused extends Error {
  constructor(message: string, readonly status = 409) { super(message); }
}

interface Details {
  order_number: string;
  order_status: string;
  payment_status: string;
  amount_paise: number;
  razorpay_order_id: string | null;
  seconds_left: number;
}

const details = (user: string, order: string) => rpc<Details | null>('razorpay_order_details', { p_user: user, p_order_id: order });

async function signedInUser(request: Request): Promise<string> {
  const authorization = request.headers.get('Authorization') ?? '';
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  });
  const user = response.ok ? await response.json() : null;
  if (!user?.id) throw new Refused('Please sign in again.', 401);
  return user.id;
}

/** Records any payment Razorpay already holds for this order. */
async function sync(order: Details) {
  if (!order.razorpay_order_id) return;
  const { items } = await razorpay<{ items: RazorpayPayment[] }>(`/orders/${order.razorpay_order_id}/payments`);
  for (const payment of items) await settle(payment);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handle(request: Request) {
  const user = await signedInUser(request);
  const body = await request.json().catch(() => ({}));
  const id = String(body.order_id ?? '');
  if (!UUID.test(id)) throw new Refused('Order not found.', 404);
  let order = await details(user, id);
  if (!order) throw new Refused('Order not found.', 404);
  const status = async () => ({ payment_status: (await details(user, id))!.payment_status });

  switch (body.action) {
    case 'start': {
      if (order.payment_status === 'pending' && order.razorpay_order_id) {
        await sync(order);
        order = (await details(user, id))!;
      }
      if (order.payment_status !== 'pending') return { payment_status: order.payment_status };
      if (order.order_status !== 'pending' || order.seconds_left < 60) {
        throw new Refused('The time to pay for this order has run out. Your items go back to your cart, so you can order again.');
      }
      let razorpayOrder = order.razorpay_order_id;
      if (!razorpayOrder) {
        const created = await razorpay<{ id: string }>('/orders', {
          amount: order.amount_paise, currency: 'INR', receipt: order.order_number, payment_capture: 1,
          notes: { order_number: order.order_number },
        });
        razorpayOrder = await rpc<string>('attach_razorpay_order', { p_order_id: id, p_razorpay_order_id: created.id });
      }
      return {
        payment_status: 'pending', key_id: keyId(), razorpay_order_id: razorpayOrder,
        amount: order.amount_paise, order_number: order.order_number, seconds_left: order.seconds_left,
      };
    }

    case 'verify': {
      const paymentId = String(body.razorpay_payment_id ?? '');
      const genuine = /^pay_[A-Za-z0-9]+$/.test(paymentId) && order.razorpay_order_id !== null &&
        await validSignature(`${order.razorpay_order_id}|${paymentId}`, String(body.razorpay_signature ?? ''), 'RAZORPAY_KEY_SECRET');
      if (!genuine) throw new Refused('This payment could not be verified.', 400);
      // Never trust the browser for the amount or the result: read the payment from Razorpay.
      const payment = await razorpay<RazorpayPayment>(`/payments/${paymentId}`);
      if (payment.order_id !== order.razorpay_order_id) throw new Refused('This payment could not be verified.', 400);
      await settle(payment);
      return status();
    }

    case 'sync':
      if (['pending', 'cancelled'].includes(order.payment_status)) await sync(order);
      return status();

    case 'cancel':
      await sync(order); // a payment may have gone through a moment ago
      return { cancelled: await rpc<boolean>('cancel_unpaid_order', { p_user: user, p_order_id: id }), ...(await status()) };

    default:
      throw new Refused('Unknown request.', 400);
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return reply({ error: 'Not allowed' }, 405);
  try {
    return reply(await handle(request));
  } catch (error) {
    if (error instanceof Refused) return reply({ error: error.message }, error.status);
    console.error(error);
    return reply({ error: 'The payment service is not responding. Please try again in a moment.' }, 502);
  }
});
