// Razorpay calls this after every payment, even if the customer closed their browser.
// Anything but a 2xx reply makes Razorpay try again later, so failures repair themselves.
import { razorpay, type RazorpayPayment, rpc, settle, validSignature } from '../_shared/razorpay.ts';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Not allowed', { status: 405 });
  const raw = await request.text();

  let event: { event: string; payload?: { payment?: { entity: RazorpayPayment } } };
  try {
    if (!(await validSignature(raw, request.headers.get('x-razorpay-signature') ?? '', 'RAZORPAY_WEBHOOK_SECRET'))) {
      return new Response('Bad signature', { status: 401 });
    }
    event = JSON.parse(raw);
  } catch (error) {
    console.error(error);
    return new Response('Could not read the message', { status: 500 });
  }

  const reported = event.payload?.payment?.entity;
  const eventId = request.headers.get('x-razorpay-event-id') ?? `${event.event}:${reported?.id ?? 'none'}`;
  try {
    // Keep only what is needed to trace a payment, never the customer's contact or card details.
    const summary = reported && {
      payment_id: reported.id, order_id: reported.order_id, status: reported.status,
      amount: reported.amount, amount_refunded: reported.amount_refunded,
    };
    if (!(await rpc<boolean>('begin_webhook_event', { p_event_id: eventId, p_event_type: event.event, p_payload: summary ?? {} }))) {
      return new Response('Already handled');
    }
    if (reported?.order_id) {
      if (event.event === 'payment.failed') {
        await rpc('record_razorpay_failure', { p_razorpay_order_id: reported.order_id, p_reason: reported.error_description ?? 'Payment failed' });
      } else if (event.event === 'payment.captured' || event.event === 'order.paid' || event.event.startsWith('refund.')) {
        // Messages can arrive late or out of order, so act on the payment as it is now.
        await settle(await razorpay<RazorpayPayment>(`/payments/${reported.id}`));
      }
    }
    await rpc('finish_webhook_event', { p_event_id: eventId });
    return new Response('ok');
  } catch (error) {
    console.error(error);
    await rpc('finish_webhook_event', { p_event_id: eventId, p_error: String(error) }).catch(() => {});
    return new Response('Failed, please retry', { status: 500 });
  }
});
