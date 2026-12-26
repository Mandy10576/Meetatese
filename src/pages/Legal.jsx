import { Link } from '../router.jsx';
import { BUSINESS as B, POLICY as P } from '../data/policy.js';
import { formatINR } from '../data/products.js';
import { useSettings } from '../features/settings/useSettings.ts';

// "Prepaid orders ship free. Cash on Delivery orders carry a flat ₹150 fee", using the live setting.
function useShippingTerms() {
  const { codFee } = useSettings();
  return codFee > 0 ? `a flat fee of ${formatINR(codFee)} per order` : 'no extra fee';
}

const Mail = () => <a href={`mailto:${B.email}`}>{B.email}</a>;
const Phone = () => <a href={`tel:${B.phoneHref}`}>{B.phone}</a>;

function LegalPage({ eyebrow = 'Policies', title, accent, intro, sections }) {
  return (
    <div className="policy legal">
      <header className="page-head wrap">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="serif">{title} {accent && <em>{accent}</em>}</h1>
        <p className="muted">Last updated: {B.updated}</p>
      </header>
      <div className="wrap policy-body">
        {intro && <section className="legal-intro">{intro}</section>}
        {sections.map(([heading, body], i) => (
          <section key={heading}>
            <h2 className="serif"><span className="legal-num">{String(i + 1).padStart(2, '0')}</span>{heading}</h2>
            {body}
          </section>
        ))}
      </div>
    </div>
  );
}

const Business = () => (
  <address className="legal-address">
    <strong>{B.brand}</strong> (operated by {B.legalName})<br />
    {B.address}<br />
    Phone: <Phone /> · Email: <Mail />
  </address>
);

/* ------------------------------------------------------------------ Terms */
export function Terms() {
  const codTerms = useShippingTerms();
  return (
    <LegalPage
      title="Terms &" accent="Conditions"
      intro={<p>These terms apply to everyone who visits <strong>{B.website}</strong> or buys from us. The website and store are run by <strong>{B.legalName}</strong> under the brand <strong>{B.brand}</strong> (“we”, “us”, “our”). By using the website or placing an order, you agree to these terms. We may update them from time to time. Changes take effect when they are posted on this page, with the date above updated.</p>}
      sections={[
        ['General conditions', (
          <ul className="legal-list">
            <li>You may not use our products or this website for any unlawful or unauthorised purpose, or in a way that breaks any law that applies to you.</li>
            <li>You may not copy, reproduce, resell or commercially use any of our products, product designs, written content, photographs, videos or packaging without our written permission.</li>
            <li>We may refuse or cancel an order at our discretion, for example when stock is limited, when our courier partners cannot deliver to your location, or when there is a problem with the payment.</li>
            <li>You agree to give us current, complete and accurate details for your purchases and your account, and to keep them up to date.</li>
            <li>You are responsible for keeping your account password safe and for all activity under your account.</li>
          </ul>
        )],
        ['Products and pricing', (
          <ul className="legal-list">
            <li>We set our prices with care and change them rarely. We may still change prices, or discontinue any product, at any time without notice.</li>
            <li>The price shown on the website when you place your order is the price you pay. All prices are in Indian Rupees (₹).</li>
            <li>Discontinued products may be removed from the website without notice.</li>
            <li>We try to show colours and textures as accurately as possible. Linen is a natural fibre, so small variations in colour, slubs and weave are normal and are not defects. Colours can also look slightly different on different screens.</li>
          </ul>
        )],
        ['Delivery and shipping', (
          <>
            <ul className="legal-list">
              <li>We ship to most serviceable PIN codes across India. Prepaid (online) orders ship free.</li>
              <li>In-stock items are usually dispatched within 1 business day of your order and delivered within 5–7 business days.</li>
              <li>Cash on Delivery is available only on PIN codes our courier partners serve, and carries {codTerms}, shown at checkout. If you refuse a confirmed Cash on Delivery order, we may decline Cash on Delivery or other service on your future orders.</li>
              <li>Where our courier partner supports it, we send you a tracking link by email or SMS.</li>
              <li>Delivery times are estimates and are not guaranteed, because they depend on courier partners and events outside our control.</li>
              <li>Shipping and Cash on Delivery charges are non-refundable.</li>
            </ul>
            <p>See our <Link to="/shipping">Shipping Policy</Link> for details.</p>
          </>
        )],
        ['Returns, refunds and cancellation', (
          <p>Returns, exchanges, refunds and cancellations are governed by our <Link to="/refund-cancellation">Refund &amp; Cancellation Policy</Link>, which forms part of these terms.</p>
        )],
        ['Gift cards and rewards', (
          <ul className="legal-list">
            <li>Gift cards and reward credit are issued only by {B.brand}, directly.</li>
            <li>The recipient receives an email with a unique code. The balance is applied as credit at checkout.</li>
            <li>A code is for the recipient only and must not be shared.</li>
            <li>Gift cards and credit can be used only on purchases from {B.website}.</li>
            <li>Gift cards are valid for 1 year from the date they are issued.</li>
            <li>We may cancel any gift card or credit that is used for spam, fraud or abuse.</li>
          </ul>
        )],
        ['Third-party websites', (
          <p>Our website may link to third-party websites and platforms such as Instagram, Facebook, X (Twitter) and WhatsApp. We do not control them and are not responsible for their content, policies or practices. Please read their terms and privacy policies before you use them or transact with them.</p>
        )],
        ['Intellectual property', (
          <p>All content on this website, including the {B.brand} name and logo, product designs, text, photographs, graphics and videos, belongs to {B.legalName} or its licensors and is protected by law. You may not use it without our written permission.</p>
        )],
        ['Limitation of liability', (
          <p>To the fullest extent the law allows, we are not liable for any indirect, incidental or consequential loss arising from your use of the website or our products. Our total liability for any claim relating to an order will not be more than the amount you paid for that order.</p>
        )],
        ['Indemnification', (
          <p>You agree to indemnify and hold harmless {B.legalName}, {B.brand}, and our affiliates, employees and suppliers from any claim or demand, including reasonable legal fees, made by any third party because of your breach of these terms or your breach of any law or the rights of a third party.</p>
        )],
        ['Governing law and jurisdiction', (
          <p>These terms are governed by the laws of India. Any dispute arising from them, from your use of the website or from any order is subject to the exclusive jurisdiction of the courts at <strong>{B.jurisdiction}</strong>.</p>
        )],
        ['Grievances and contact', (
          <>
            <p>For any question or complaint about these terms or your order, contact us. Our Grievance Officer acknowledges complaints within 48 hours and aims to resolve them within one month, as required by the Consumer Protection (E-Commerce) Rules, 2020.</p>
            <Business />
          </>
        )],
      ]}
    />
  );
}

/* ---------------------------------------------------------------- Privacy */
export function Privacy() {
  return (
    <LegalPage
      title="Privacy" accent="Policy"
      intro={<p>This policy explains how <strong>{B.legalName}</strong>, which runs the <strong>{B.brand}</strong> website and store at <strong>{B.website}</strong> (the “Services”), collects, uses and shares your personal information. It is written to comply with the Information Technology Act, 2000, its rules, and the Digital Personal Data Protection Act, 2023. If these terms and our Terms &amp; Conditions conflict, this policy applies to how we handle your personal information.</p>}
      sections={[
        ['Personal information we collect', (
          <ul className="legal-list">
            <li><strong>Contact details:</strong> your name, billing and shipping address, phone number and email address.</li>
            <li><strong>Payment information:</strong> payment method, transaction ID and payment confirmation. Card, UPI and bank details are entered directly with our payment partner. We never see or store your full card number.</li>
            <li><strong>Account information:</strong> your login email, password (stored only in encrypted, hashed form), saved addresses and preferences.</li>
            <li><strong>Order and shopping information:</strong> items you view, add to your cart or wishlist, buy, return, exchange or cancel, and your past orders.</li>
            <li><strong>Communications:</strong> messages you send us, including customer support requests by email, phone or WhatsApp.</li>
            <li><strong>Device information:</strong> your device, browser, network and IP address.</li>
            <li><strong>Usage information:</strong> how and when you use the Services.</li>
          </ul>
        )],
        ['Where we get it', (
          <ul className="legal-list">
            <li>Directly from you, when you create an account, place an order or contact us.</li>
            <li>Automatically from your device, through essential browser storage (see “Cookies and browser storage” below).</li>
            <li>From our service providers, such as payment and courier partners, when they process your order.</li>
          </ul>
        )],
        ['How we use it', (
          <ul className="legal-list">
            <li><strong>To provide our Services:</strong> to process payments, fulfil and ship orders, manage your account, handle returns and exchanges, and send order updates.</li>
            <li><strong>To improve our Services:</strong> to understand what customers like and improve our products and website.</li>
            <li><strong>Marketing:</strong> to send you offers and news by email, SMS or WhatsApp, only where you have agreed. You can unsubscribe at any time.</li>
            <li><strong>Security and fraud prevention:</strong> to verify accounts and detect fraud, abuse and illegal activity.</li>
            <li><strong>Customer support:</strong> to answer your questions and resolve complaints.</li>
            <li><strong>Legal reasons:</strong> to comply with the law, respond to lawful requests, keep tax and accounting records, and enforce our terms.</li>
          </ul>
        )],
        ['Who we share it with', (
          <>
            <p>We do not sell your personal information. We share it only as needed to run our business, with:</p>
            <ul className="legal-list">
              <li><strong>Hosting and database providers</strong> that store our website, accounts and order data securely on our behalf.</li>
              <li><strong>Payment partners</strong>, such as Razorpay, to process online payments and refunds.</li>
              <li><strong>Courier and logistics partners</strong>, who receive your name, address and phone number to deliver your order.</li>
              <li><strong>Email and messaging providers</strong>, to send you order updates and, if you agree, marketing messages.</li>
              <li><strong>Government or law enforcement authorities</strong>, when the law requires it, or to protect our rights, our customers or the public.</li>
              <li><strong>A buyer or successor</strong>, if our business is sold, merged or restructured.</li>
            </ul>
            <p>These providers may use your information only to provide services to us, and must keep it confidential and secure.</p>
          </>
        )],
        ['Cookies and browser storage', (
          <p>We use your browser’s storage only for things the website needs to work: keeping you signed in, and remembering your cart and wishlist when you are not signed in. We do not use advertising or tracking cookies. If you block browser storage, some features, such as the cart and sign-in, may not work.</p>
        )],
        ['Third-party websites', (
          <p>Our website may link to other websites and social platforms. We are not responsible for their privacy or security practices, so please read their policies. Anything you post on a public social platform may be seen by others.</p>
        )],
        ['Children', (
          <p>Our Services are not meant for children under 18. We do not knowingly collect personal information from children. If you are a parent or guardian and believe your child has given us personal information, contact us and we will delete it.</p>
        )],
        ['Security and how long we keep it', (
          <>
            <p>We protect your information with reasonable security practices, including encrypted connections (HTTPS), encrypted password storage and strict access controls on our database, so customers can see only their own data. No method of storage or transmission is completely secure, so we cannot guarantee absolute security. Please do not send sensitive information, such as card numbers, by email or WhatsApp.</p>
            <p>We keep your information for as long as your account is active and as long as we need it to provide our Services, meet legal, tax and accounting requirements, resolve disputes and enforce our agreements.</p>
          </>
        )],
        ['Your rights and choices', (
          <>
            <p>Under Indian law you have the right to:</p>
            <ul className="legal-list">
              <li><strong>Access</strong> the personal information we hold about you.</li>
              <li><strong>Correct or update</strong> it. You can edit your profile and addresses in your account at any time.</li>
              <li><strong>Erase</strong> it, unless we must keep it by law.</li>
              <li><strong>Withdraw consent</strong> to marketing at any time, by using the unsubscribe link or contacting us. Order and account messages will continue.</li>
              <li><strong>Nominate</strong> another person to exercise these rights on your behalf if you die or become unable to.</li>
              <li><strong>Raise a grievance</strong> with us, and if you are not satisfied, with the Data Protection Board of India.</li>
            </ul>
            <p>To make a request, contact us using the details below. We may need to verify your identity first. We will not treat you differently for exercising your rights.</p>
          </>
        )],
        ['Changes to this policy', (
          <p>We may update this policy from time to time. We will post the new version on this page and update the “Last updated” date above.</p>
        )],
        ['Grievance Officer and contact', (
          <>
            <p>For questions, requests or complaints about your personal information, contact our Grievance Officer. We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>
            <address className="legal-address">
              <strong>Grievance Officer</strong>, {B.legalName}<br />
              {B.address}<br />
              Phone: <Phone /> · Email: <Mail />
            </address>
          </>
        )],
      ]}
    />
  );
}

/* ------------------------------------------------------ Refund & cancellation */
export function RefundCancellation() {
  return (
    <LegalPage
      title="Refund &" accent="Cancellation"
      intro={<p>We want you to love every {B.brand} piece. If something is not right, this policy explains when you can return or exchange it and how refunds work. For the step-by-step process, see <Link to="/returns">Returns &amp; Exchanges</Link>.</p>}
      sections={[
        ['Cancellation', (
          <ul className="legal-list">
            <li>Orders cannot be cancelled once they have been placed.</li>
            <li>We may cancel an order ourselves, for example if an item is out of stock, we cannot deliver to your PIN code, or there is a payment problem. If you have already paid, we refund you in full to your original payment method.</li>
          </ul>
        )],
        ['Return and exchange window', (
          <ul className="legal-list">
            <li>You can ask to return or exchange an item within <strong>{P.windowDays} days of delivery</strong>.</li>
            <li>To start, contact us on WhatsApp or email with your order ID and tell us whether you want a refund or an exchange. For an exchange, tell us the size or colour you want.</li>
            <li>We try to arrange a pickup within 1–2 days, but pickup is not guaranteed for every PIN code. If we cannot arrange one, we will ask you to ship the item back to us.</li>
            <li>Exchanges depend on stock. If your choice is unavailable, we will contact you with the options.</li>
          </ul>
        )],
        ['Fees', (
          <ul className="legal-list">
            <li><strong>Exchange</strong> for another size or colour: a flat fee of <strong>{formatINR(P.exchangeFee)} per item</strong>, paid before we arrange the pickup. It covers the pickup and delivery of your new piece.</li>
            <li><strong>Return for a refund</strong>: a flat fee of <strong>{formatINR(P.refundFee)} per item</strong>, deducted from your refund. It covers the pickup.</li>
            <li><strong>Damaged, defective or wrong item</strong>: no fee, if reported as explained below.</li>
          </ul>
        )],
        ['Eligibility', (
          <>
            <p>A return or exchange is accepted only if:</p>
            <ul className="legal-list">
              <li>it is requested within {P.windowDays} days of delivery;</li>
              <li>the item is unworn, unwashed and unaltered, and free of stains, scent or damage;</li>
              <li>all original tags are attached; and</li>
              <li>it is returned in the original {B.brand} packaging.</li>
            </ul>
            <p>Items marked <strong>Final Sale</strong> cannot be returned or exchanged. Items sold as samples may have minor imperfections, such as loose threads or small stitching or fit differences, and these are not defects.</p>
          </>
        )],
        ['Returns we cannot accept', (
          <ul className="legal-list">
            <li>Items returned after the {P.windowDays}-day window, items that have been used, and items without their original packaging or tags will not be refunded or exchanged.</li>
            <li>Items sent back to us without first contacting us, or that are not eligible, may not be returned to you and may be recycled or discarded without notice. An additional service charge may apply, and we may refuse future service.</li>
          </ul>
        )],
        ['Refunds', (
          <ul className="legal-list">
            <li>We issue a refund only after the item reaches our warehouse and passes a quality check.</li>
            <li>We start your refund within {P.refundHours} hours of receiving the item. It can take up to {P.refundBankDays} business days to appear in your account.</li>
            <li>A flat fee of {formatINR(P.refundFee)} per item is deducted from every refund.</li>
            <li>For Cash on Delivery orders, a further {formatINR(P.codFee)} is deducted, because this amount is charged to us for collecting the cash.</li>
            <li>Prepaid orders are refunded to the original payment method. Cash on Delivery orders are refunded to your bank account or UPI ID.</li>
            <li>Shipping and Cash on Delivery charges are non-refundable.</li>
          </ul>
        )],
        ['Damaged, wrong or missing items', (
          <ul className="legal-list">
            <li>Check the outer packaging and seal when your parcel arrives. If it is torn, crushed, opened or re-taped, refuse the delivery, or write “package tampered” on the delivery receipt, and photograph it.</li>
            <li>Record one clear, continuous and unedited unboxing video. It must start with the sealed parcel, show the shipping label with your order ID and every side, and show every item as you open it.</li>
            <li>Send the video, photos and your order ID to us within <strong>{P.claimHours} hours of delivery</strong>. Claims without a valid unboxing video may not be accepted.</li>
            <li>For a manufacturing defect, email us from the email address used for the order, within {P.windowDays} days of delivery. As a small business, we cannot accept defect claims after this period.</li>
          </ul>
        )],
        ['Contact', (
          <>
            <p>For returns, exchanges or refunds, message us on WhatsApp at <a href={`https://wa.me/${P.whatsapp}`} target="_blank" rel="noreferrer">{B.phone}</a> or email <Mail /> with your order ID.</p>
            <Business />
          </>
        )],
      ]}
    />
  );
}

/* --------------------------------------------------------------- Shipping */
export function Shipping() {
  const codTerms = useShippingTerms();
  return (
    <LegalPage
      title="Shipping" accent="Policy"
      sections={[
        ['Where we ship', (
          <p>We ship to most serviceable PIN codes across India. You can check delivery to your PIN code on any product page. We do not ship outside India at present.</p>
        )],
        ['Dispatch and delivery times', (
          <ul className="legal-list">
            <li>In-stock items are usually dispatched within 1 business day of your order.</li>
            <li>Delivery usually takes 5–7 business days after dispatch, depending on your location.</li>
            <li>For items that are not in stock, we show the estimated shipping time before you order.</li>
            <li>Business days are Monday to Saturday, excluding public holidays.</li>
            <li>Delivery times are estimates and are not guaranteed. Delays can happen because of courier partners, weather, strikes, holidays or other events outside our control.</li>
          </ul>
        )],
        ['Shipping charges', (
          <ul className="legal-list">
            <li><strong>Prepaid orders</strong> (UPI, cards and netbanking) ship free, whatever the order value.</li>
            <li><strong>Cash on Delivery orders</strong> are available on serviceable PIN codes and carry {codTerms}, shown at checkout before you place the order.</li>
            <li>Shipping and Cash on Delivery charges are non-refundable.</li>
          </ul>
        )],
        ['Tracking your order', (
          <p>Once your order is dispatched, we send you a tracking link by email or SMS where our courier partner supports it. You can also see your order status in <Link to="/account/orders">My orders</Link>.</p>
        )],
        ['Cash on Delivery', (
          <p>Please keep the exact amount ready when your order arrives. If you refuse a confirmed Cash on Delivery order, we may decline Cash on Delivery, or service altogether, on your future orders.</p>
        )],
        ['Failed delivery', (
          <p>Please make sure your address and phone number are correct. If a delivery fails because the address is wrong or incomplete, or because no one was available after the courier’s attempts, the parcel is returned to us. We will contact you to arrange delivery again, and an additional shipping charge may apply.</p>
        )],
        ['Contact', <Business />],
      ]}
    />
  );
}
