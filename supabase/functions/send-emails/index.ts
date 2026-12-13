// Sends the queued order emails through Resend. The database wakes this function whenever
// an email is queued, and again every minute while anything is still waiting. It only ever
// sends what the database queued, so calling it needs nothing but the shared worker secret.
import { rpc } from '../_shared/razorpay.ts';
import { type Kind, type Order, render } from './templates.ts';

const FROM = 'Meet at Ease <orders@meetatease.in>';
const REPLY_TO = 'meetatease@gmail.com';
const SHOP_EMAIL = 'meetatease@gmail.com';
const RESEND_URL = Deno.env.get('RESEND_API_URL') ?? 'https://api.resend.com/emails'; // overridden only in local tests
const GAP_MS = 600;           // Resend allows a few requests a second
const TIME_BUDGET_MS = 40_000;

interface Queued {
  id: string;
  kind: Kind;
  to: string | null;
  data: Record<string, unknown>;
  order: Order | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function sameSecret(given: string, expected: string): Promise<boolean> {
  const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Returns the Resend id, or throws with `permanent` set when retrying cannot help. */
async function send(email: Queued): Promise<string> {
  if (!email.order) throw Object.assign(new Error('The order no longer exists'), { permanent: true });
  const message = render(email.kind, email.order, email.data);
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': email.id, // a retried batch is never delivered twice
    },
    body: JSON.stringify({
      from: FROM,
      to: [email.kind === 'shop_new_order' ? SHOP_EMAIL : email.to],
      reply_to: message.replyTo ?? REPLY_TO,
      subject: message.subject,
      html: message.html,
      text: message.text,
      tags: [{ name: 'kind', value: email.kind }],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null);
  if (response.ok && body?.id) return body.id;
  const reason = `Resend ${response.status}: ${body?.message ?? body?.name ?? 'no details'}`;
  // 4xx other than rate limits and auth problems mean the email itself is wrong.
  const permanent = response.status >= 400 && response.status < 500 && ![401, 403, 409, 429].includes(response.status);
  throw Object.assign(new Error(reason), { permanent });
}

Deno.serve(async (request) => {
  const expected = Deno.env.get('EMAIL_WORKER_SECRET');
  if (request.method !== 'POST' || !expected || !(await sameSecret(request.headers.get('x-worker-secret') ?? '', expected))) {
    return new Response('Not allowed', { status: 401 });
  }
  if (!Deno.env.get('RESEND_API_KEY')) return new Response('RESEND_API_KEY is not set', { status: 500 });

  const started = Date.now();
  let sent = 0;
  let failed = 0;
  while (Date.now() - started < TIME_BUDGET_MS) {
    const batch = await rpc<Queued[]>('claim_emails', { p_limit: 10 });
    if (!batch.length) break;
    for (const email of batch) {
      try {
        const id = await send(email);
        await rpc('finish_email', { p_id: email.id, p_provider_id: id });
        sent++;
      } catch (error) {
        const e = error as Error & { permanent?: boolean };
        await rpc('finish_email', { p_id: email.id, p_error: e.message || 'Unknown error', p_permanent: !!e.permanent });
        failed++;
      }
      await sleep(GAP_MS);
    }
  }
  return Response.json({ sent, failed });
});
