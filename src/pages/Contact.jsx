import { Link } from '../router.jsx';
import { BUSINESS as B, POLICY as P } from '../data/policy.js';

export default function Contact() {
  const text = encodeURIComponent('Hello Meet at Ease, I need help with: ');
  return (
    <div className="policy legal">
      <header className="page-head wrap">
        <p className="eyebrow">Customer Care</p>
        <h1 className="serif">Contact <em>Us</em></h1>
        <p className="muted">Questions about an order, sizing, returns or our linen? We are happy to help.</p>
      </header>

      <div className="wrap policy-body">
        <section>
          <ul className="contact-cards">
            <li>
              <h3>WhatsApp</h3>
              <a href={`https://wa.me/${P.whatsapp}?text=${text}`} target="_blank" rel="noreferrer">{B.phone}</a>
              <p className="muted">We usually reply within a few hours.</p>
            </li>
            <li>
              <h3>Call us</h3>
              <a href={`tel:${B.phoneHref}`}>{B.phone}</a>
              <p className="muted">{B.hours}</p>
            </li>
            <li>
              <h3>Email</h3>
              <a href={`mailto:${B.email}`}>{B.email}</a>
              <p className="muted">We reply within 1 business day.</p>
            </li>
          </ul>
          <div className="policy-actions">
            <a className="btn btn-primary" href={`https://wa.me/${P.whatsapp}?text=${text}`} target="_blank" rel="noreferrer">Message us on WhatsApp</a>
            <a className="btn btn-outline" href={`mailto:${B.email}`}>Send an email</a>
          </div>
        </section>

        <section>
          <h2 className="serif">Registered address</h2>
          <address className="legal-address">
            <strong>{B.brand}</strong><br />
            Registered legal entity: {B.legalName}<br />
            {B.address}
          </address>
        </section>

        <section>
          <h2 className="serif">Grievance Officer</h2>
          <p>If your concern is not resolved, write to our Grievance Officer at <a href={`mailto:${B.email}`}>{B.email}</a> or call <a href={`tel:${B.phoneHref}`}>{B.phone}</a>. We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>
        </section>

        <section>
          <h2 className="serif">Helpful links</h2>
          <ul className="legal-links">
            <li><Link to="/returns">Returns &amp; Exchanges</Link></li>
            <li><Link to="/refund-cancellation">Refund &amp; Cancellation Policy</Link></li>
            <li><Link to="/shipping">Shipping Policy</Link></li>
            <li><Link to="/terms">Terms &amp; Conditions</Link></li>
            <li><Link to="/privacy">Privacy Policy</Link></li>
          </ul>
        </section>
      </div>
    </div>
  );
}
