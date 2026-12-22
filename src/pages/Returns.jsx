import Accordion from '../components/Accordion.jsx';
import { Link } from '../router.jsx';
import { POLICY } from '../data/policy.js';
import { formatINR } from '../data/products.js';

const P = POLICY;

function Contact() {
  const text = encodeURIComponent('Hello Meet at Ease, I need help with a return or exchange. My order ID is: ');
  if (!P.whatsapp && !P.email) {
    return <p className="muted">Our support contact will be published here shortly.</p>;
  }
  return (
    <div className="policy-actions">
      {P.whatsapp && <a className="btn btn-primary" href={`https://wa.me/${P.whatsapp}?text=${text}`} target="_blank" rel="noreferrer">Message us on WhatsApp</a>}
      {P.email && <a className="btn btn-outline" href={`mailto:${P.email}?subject=Return%20or%20Exchange`}>Email Support</a>}
    </div>
  );
}

const Steps = ({ items }) => (
  <ol className="steps">
    {items.map(([title, body]) => (
      <li key={title}><div><h3>{title}</h3><p>{body}</p></div></li>
    ))}
  </ol>
);

export default function Returns() {
  return (
    <div className="policy">
      <header className="page-head wrap">
        <p className="eyebrow">Customer Care</p>
        <h1 className="serif">Returns <em>&amp; Exchanges</em></h1>
        <p className="muted">If something isn’t quite right, you have {P.windowDays} days from the date of delivery to ask for a return or an exchange.</p>
      </header>

      <div className="wrap policy-body">
        <ul className="policy-facts">
          <li><strong>{P.windowDays} days</strong><span>to request, from delivery</span></li>
          <li><strong>1–2 days</strong><span>to arrange pickup</span></li>
          <li><strong>{P.refundHours} hrs</strong><span>to start your refund</span></li>
        </ul>

        <section>
          <h2 className="serif">Costs at a glance</h2>
          <div className="table-wrap">
            <table className="fee-table">
              <thead><tr><th scope="col">What you want</th><th scope="col">Cost per item</th></tr></thead>
              <tbody>
                <tr><th scope="row">Exchange for another size or colour</th><td>{formatINR(P.exchangeFee)}</td></tr>
                <tr><th scope="row">Return for a refund</th><td>{formatINR(P.refundFee)}<small>taken from your refund</small></td></tr>
                <tr><th scope="row">Damaged, defective or wrong item</th><td><strong>Free</strong></td></tr>
              </tbody>
            </table>
          </div>
          <p className="muted">The fee includes the pickup we arrange from your door, and for an exchange, delivery of your new piece.</p>
        </section>

        <section>
          <h2 className="serif">How to start</h2>
          <p>Contact us with your <strong>order ID</strong> and tell us whether you would like a refund or an exchange. For an exchange, include the size or colour you want.</p>
          <Contact />
        </section>

        <section>
          <h2 className="serif">Return process</h2>
          <Steps items={[
            ['Request', 'Send us your order ID and the reason for the return.'],
            ['Pickup', 'We schedule a pickup within 1–2 days.'],
            ['Quality check', 'We inspect the garment when it reaches our warehouse. A refund is issued only if it passes.'],
            ['Refund', `We start your refund within ${P.refundHours} hours of receiving the item. It can take up to ${P.refundBankDays} business days to appear in your account.`],
          ]} />
          <div className="policy-note">
            <h3>Refund deductions</h3>
            <ul>
              <li>A flat fee of {formatINR(P.refundFee)} per item is deducted from every refund.</li>
              <li>Cash on Delivery orders have a further {formatINR(P.codFee)} deducted.</li>
              <li>Prepaid orders are refunded to the original payment method. Cash on Delivery orders are refunded by UPI or bank transfer.</li>
            </ul>
          </div>
        </section>

        <section>
          <h2 className="serif">Exchange process</h2>
          <Steps items={[
            ['Request', 'Send us your order ID with the new size or colour.'],
            ['Pay the exchange fee', `We send you a UPI or payment link for the ${formatINR(P.exchangeFee)} exchange fee per item.`],
            ['Pickup', 'We coordinate a pickup within 1–2 days.'],
            ['Replacement', 'Your new piece is shipped and usually arrives in 5–7 days. Allow up to 10 days in total.'],
          ]} />
          <p className="muted">Exchanges depend on stock. If your choice is unavailable, we will contact you with the options.</p>
        </section>

        <section>
          <h2 className="serif">What can be returned</h2>
          <ul className="checks">
            <li>Unworn, unwashed and unaltered garments</li>
            <li>Original condition, free of stains, scent or damage</li>
            <li>All original tags still attached</li>
            <li>Sent back in the original Meet at Ease packaging</li>
          </ul>
          <p className="muted">Natural slubs and small variations in the weave are part of linen and are not defects.</p>
        </section>

        <section>
          <h2 className="serif">Damaged, wrong or missing items</h2>
          <Steps items={[
            ['Check before you accept', 'If the parcel is torn, crushed, opened or re-taped, refuse the delivery, or write “package tampered” on the delivery receipt. Photograph the parcel.'],
            ['Record your unboxing', 'Film one continuous, unedited video showing the sealed parcel, the shipping label with order ID, every side, and the contents as you open it.'],
            [`Report within ${P.claimHours} hours`, `Send us the video, photos and order ID within ${P.claimHours} hours of delivery. Claims without a clear unboxing video may not be accepted.`],
          ]} />
        </section>

        <section>
          <h2 className="serif">Common questions</h2>
          <Accordion items={[
            { title: 'When does the return window begin?', content: <p>On the day your order is marked delivered by the courier.</p> },
            { title: 'Is there a fee for exchanges or returns?', content: <p>Yes. An exchange for another size or colour costs {formatINR(P.exchangeFee)} per item. A return for a refund costs {formatINR(P.refundFee)} per item, which we deduct from your refund. Both include the pickup. There is no fee if the item arrived damaged, defective or wrong.</p> },
            { title: 'Can I exchange for a different size?', content: <p>Yes, subject to stock. Check the size chart on the product page before you choose.</p> },
            { title: 'Which size should I pick?', content: <p>Our <Link to="/shop"><u>product pages</u></Link> include garment measurements in inches and centimetres.</p> },
          ]} />
        </section>
      </div>
    </div>
  );
}
