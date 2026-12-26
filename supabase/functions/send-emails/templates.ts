// The order emails. Plain tables and inline styles, because that is what email apps understand.

export const SITE = 'https://www.meetatease.in';
const WHATSAPP = '918866810058';
const PHONE = '+91 88668 10058';
const ADDRESS = 'Rajkamal Emporium, Station Road, Sachin, Surat, Gujarat 394230';
const RETURN_DAYS = 7;

const NAVY = '#1A2036';
const LINEN = '#F4F1EA';
const INK = '#1F2430';
const MUTED = '#6B6F7A';
const LINE = '#E4DFD4';

export type Kind = 'order_placed' | 'order_shipped' | 'order_delivered' | 'order_cancelled' | 'refund_processed' | 'shop_new_order';

export interface Order {
  id: string;
  number: string;
  status: string;
  method: 'razorpay' | 'cod';
  placed_at: string;
  email: string | null;
  subtotal: number;
  discount: number;
  coupon: string | null;
  shipping: number;
  total: number;
  address: Record<string, string | null>;
  note: string | null;
  cancel_reason: string | null;
  items: { name: string; size: string; color: string; quantity: number; unit_price: number; line_total: number }[];
  payment: { status: string; amount: number; refunded: number; payment_id: string | null } | null;
  shipment: { courier: string | null; awb: string | null; tracking_url: string | null; eta: string | null } | null;
}

export interface Email {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

// ---------------------------------------------------------------- helpers
const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const rupees = (value: number) => {
  const whole = Number.isInteger(Number(value));
  return '₹' + Number(value).toLocaleString('en-IN', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
};

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

const firstName = (o: Order) => (o.address.full_name ?? '').trim().split(/\s+/)[0] || 'there';

const paidOnline = (o: Order) => o.method === 'razorpay' && !!o.payment && o.payment.status !== 'pending';

const safeUrl = (url: string | null | undefined) => (url && /^https:\/\//i.test(url) ? url : null);

const addressLines = (a: Order['address']) =>
  [a.full_name, [a.line1, a.line2, a.landmark].filter(Boolean).join(', '), `${a.city ?? ''}, ${a.state ?? ''} ${a.pincode ?? ''}`, a.phone ? `+91 ${a.phone}` : null]
    .filter((line) => line && line.trim() && line.trim() !== ',');

// ---------------------------------------------------------------- building blocks
const p = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK};">${html}</p>`;

const button = (label: string, href: string) => `
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px;"><tr>
    <td style="background:${NAVY};border-radius:2px;">
      <a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:600;letter-spacing:.04em;color:#ffffff;text-decoration:none;">${esc(label)}</a>
    </td></tr></table>`;

const box = (inner: string) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;border:1px solid ${LINE};border-radius:2px;">
    <tr><td style="padding:16px 18px;">${inner}</td></tr></table>`;

const heading = (text: string) =>
  `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};">${esc(text)}</p>`;

function summary(o: Order): string {
  const rows = o.items.map((i) => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:14px;line-height:1.45;color:${INK};">
        ${esc(i.name)}<br><span style="color:${MUTED};font-size:13px;">${esc(i.color)} · Size ${esc(i.size)} · Qty ${i.quantity}</span>
      </td>
      <td align="right" style="padding:8px 0 8px 12px;border-bottom:1px solid ${LINE};font-size:14px;color:${INK};white-space:nowrap;vertical-align:top;">${rupees(i.line_total)}</td>
    </tr>`).join('');
  const line = (label: string, value: string, strong = false) => `
    <tr>
      <td style="padding:4px 0;font-size:14px;color:${strong ? INK : MUTED};${strong ? 'font-weight:700;' : ''}">${label}</td>
      <td align="right" style="padding:4px 0;font-size:14px;color:${INK};white-space:nowrap;${strong ? 'font-weight:700;' : ''}">${value}</td>
    </tr>`;
  return box(`
    ${heading(`Order ${o.number} · ${date(o.placed_at)}`)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
      ${line('Subtotal', rupees(o.subtotal))}
      ${o.discount > 0 ? line(`Discount${o.coupon ? ` (${esc(o.coupon)})` : ''}`, '−' + rupees(o.discount)) : ''}
      ${o.method === 'cod' && o.shipping > 0
        ? line('Shipping', 'Free') + line('Cash on Delivery fee', rupees(o.shipping))
        : line('Shipping', o.shipping > 0 ? rupees(o.shipping) : 'Free')}
      ${line('Total', rupees(o.total), true)}
      ${line('Payment', o.method === 'cod' ? 'Cash on Delivery' : 'Paid online')}
    </table>`);
}

const shipTo = (o: Order) => box(`${heading('Delivering to')}
  <p style="margin:0;font-size:14px;line-height:1.6;color:${INK};">${addressLines(o.address).map(esc).join('<br>')}</p>`);

const CUSTOMER_FOOTER = `Questions? Reply to this email or message us on
        <a href="https://wa.me/${WHATSAPP}" style="color:${NAVY};">WhatsApp</a> at ${PHONE}.`;

function layout(preheader: string, title: string, body: string, footer = CUSTOMER_FOOTER): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${LINEN};font-family:Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${LINEN};">
<tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;">
    <tr><td align="center" style="background:${NAVY};padding:26px 20px;">
      <a href="${SITE}" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;letter-spacing:.12em;color:#ffffff;text-decoration:none;">MEET AT EASE</a>
    </td></tr>
    <tr><td style="padding:32px 28px 12px;">
      <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:26px;line-height:1.25;color:${NAVY};">${esc(title)}</h1>
      ${body}
    </td></tr>
    <tr><td style="padding:8px 28px 30px;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:${MUTED};">${footer}</p>
    </td></tr>
  </table>
  <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:${MUTED};">${ADDRESS}<br>
    <a href="${SITE}" style="color:${MUTED};">meetatease.in</a></p>
</td></tr></table></body></html>`;
}

/** A readable plain-text copy, built from the same words. */
function plain(title: string, paragraphs: string[], o: Order, extra: string[] = [],
               footer = `Questions? Reply to this email or WhatsApp us at ${PHONE}.`): string {
  const items = o.items.map((i) => `- ${i.name} (${i.color}, size ${i.size}) x ${i.quantity}: ${rupees(i.line_total)}`);
  return [
    'MEET AT EASE', '', title, '', ...paragraphs.flatMap((x) => [x, '']),
    `Order ${o.number} (${date(o.placed_at)})`, ...items, `Total: ${rupees(o.total)}`, '',
    ...extra,
    footer, '', ADDRESS, SITE,
  ].join('\n');
}

// ---------------------------------------------------------------- the emails
export function render(kind: Kind, o: Order, data: Record<string, unknown>): Email {
  const orderUrl = `${SITE}/account/orders/${o.id}`;
  const hi = p(`Hi ${esc(firstName(o))},`);

  switch (kind) {
    case 'order_placed': {
      const words = paidOnline(o)
        ? [`Thank you for your order. We have received your payment of ${rupees(o.total)}.`,
           'We will pack your shirts with care and email you as soon as they ship.']
        : ['Thank you for your order. We will pack your shirts with care and email you as soon as they ship.',
           `Please keep ${rupees(o.total)} ready to pay the courier on delivery.`];
      const title = 'Thank you for your order';
      return {
        subject: `Your Meet at Ease order ${o.number}`,
        html: layout(words[0], title, hi + words.map((w) => p(esc(w))).join('') + summary(o) + shipTo(o) + button('View your order', orderUrl)),
        text: plain(title, words, o, [`View your order: ${orderUrl}`, '']),
      };
    }

    case 'order_shipped': {
      const s = o.shipment;
      const tracking = safeUrl(s?.tracking_url);
      const words = ['Good news: your order is on its way.'];
      if (o.method === 'cod' && o.payment?.status === 'pending') words.push(`Please keep ${rupees(o.total)} ready to pay the courier.`);
      const details = s && (s.courier || s.awb || s.eta)
        ? box(`${heading('Tracking')}<p style="margin:0;font-size:14px;line-height:1.7;color:${INK};">
            ${s.courier ? `Courier: ${esc(s.courier)}<br>` : ''}${s.awb ? `Tracking number: ${esc(s.awb)}<br>` : ''}${s.eta ? `Expected by: ${esc(date(s.eta))}` : ''}</p>`)
        : '';
      const title = 'Your order is on its way';
      return {
        subject: `Your order ${o.number} has shipped`,
        html: layout(words[0], title, hi + words.map((w) => p(esc(w))).join('') + details + summary(o) +
          button(tracking ? 'Track your parcel' : 'View your order', tracking ?? orderUrl)),
        text: plain(title, words, o, [
          ...(s?.courier ? [`Courier: ${s.courier}`] : []), ...(s?.awb ? [`Tracking number: ${s.awb}`] : []),
          `${tracking ? 'Track your parcel' : 'View your order'}: ${tracking ?? orderUrl}`, '']),
      };
    }

    case 'order_delivered': {
      const words = ['Your order has been delivered. We hope you enjoy wearing it.',
        `If the size or anything else is not right, you can ask for an exchange or return within ${RETURN_DAYS} days of delivery.`];
      const title = 'Your order has arrived';
      return {
        subject: `Your order ${o.number} has been delivered`,
        html: layout(words[0], title, hi + words.map((w) => p(esc(w))).join('') + summary(o) +
          button('View your order', orderUrl) +
          p(`<a href="${SITE}/returns" style="color:${NAVY};">Read our exchange and return policy</a>`)),
        text: plain(title, words, o, [`View your order: ${orderUrl}`, `Exchanges and returns: ${SITE}/returns`, '']),
      };
    }

    case 'order_cancelled': {
      const words = ['Your order has been cancelled.'];
      if (o.cancel_reason) words.push(`Reason: ${o.cancel_reason}`);
      if (paidOnline(o)) {
        const owed = (o.payment!.amount ?? 0) - (o.payment!.refunded ?? 0);
        words.push(owed > 0
          ? `We will refund ${rupees(owed)} to your original payment method. You will get another email when the refund is on its way.`
          : 'Your payment has already been refunded.');
      } else {
        words.push('You have not been charged anything.');
      }
      const title = 'Your order has been cancelled';
      return {
        subject: `Your order ${o.number} has been cancelled`,
        html: layout(words[0], title, hi + words.map((w) => p(esc(w))).join('') + summary(o) + button('Continue shopping', `${SITE}/shop`)),
        text: plain(title, words, o, [`Continue shopping: ${SITE}/shop`, '']),
      };
    }

    case 'refund_processed': {
      const amount = Number(data.amount ?? 0);
      const words = [
        data.late_payment
          ? `Your payment reached us after order ${o.number} had already been cancelled, so we have refunded ${rupees(amount)} in full.`
          : `We have refunded ${rupees(amount)} for order ${o.number}.`,
        'It usually reaches your account in 5 to 7 working days, depending on your bank.',
      ];
      if (o.payment?.payment_id) words.push(`Payment reference: ${o.payment.payment_id}`);
      const title = 'Your refund is on its way';
      return {
        subject: `Refund of ${rupees(amount)} for order ${o.number}`,
        html: layout(words[0], title, hi + words.map((w) => p(esc(w))).join('') + summary(o)),
        text: plain(title, words, o),
      };
    }

    case 'shop_new_order': {
      const paid = paidOnline(o);
      const adminUrl = `${SITE}/admin/orders/${o.id}`;
      const customer = box(`${heading('Customer')}
        <p style="margin:0;font-size:14px;line-height:1.6;color:${INK};">${addressLines(o.address).map(esc).join('<br>')}
        ${o.email ? `<br><a href="mailto:${esc(o.email)}" style="color:${NAVY};">${esc(o.email)}</a>` : ''}</p>
        ${o.note ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:${INK};"><strong>Note:</strong> ${esc(o.note)}</p>` : ''}`);
      const first = paid ? `Paid online: ${rupees(o.total)}.` : `Cash on Delivery: collect ${rupees(o.total)}.`;
      const title = `New order ${o.number}`;
      return {
        subject: `New order ${o.number} · ${rupees(o.total)} · ${paid ? 'Paid online' : 'COD'}`,
        html: layout(first, title, p(esc(first)) + p('Please confirm it in the admin panel and pack it.') + summary(o) + customer +
          button('Open in admin panel', adminUrl), o.email ? 'Reply to this email to write to the customer.' : 'Sent by the Meet at Ease shop.'),
        text: plain(title, [first, 'Please confirm it in the admin panel and pack it.'], o,
          [...addressLines(o.address).map(String), o.email ?? '', o.note ? `Note: ${o.note}` : '', `Admin panel: ${adminUrl}`, ''],
          o.email ? 'Reply to this email to write to the customer.' : 'Sent by the Meet at Ease shop.'),
        replyTo: o.email ?? undefined,
      };
    }
  }
}
