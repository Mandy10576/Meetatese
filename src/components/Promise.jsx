import { Link } from '../router.jsx';

const PROMISES = [
  ['We sell exactly what we promise.', 'When we say 100% pure European flax linen, it is 100% pure European flax linen — tested, verified, and unadulterated.'],
  ['No gimmicks, no shortcuts.', 'Every thread, button, seam, and wash is executed with meticulous precision.'],
  ['Guaranteed every single time.', 'We don’t ship a garment unless it meets our uncompromising standard of craft.'],
];

export function PromiseBanner() {
  return (
    <section className="promise" id="promise">
      <div className="wrap promise-in">
        <p className="eyebrow">The Promise of Truth · Made in India</p>
        <h2 className="serif">A global standard, <em>rooted in India.</em></h2>
        <p className="promise-motto">No gimmick. No lies. Just pure trust and guaranteed quality.</p>
        <p className="promise-text">Our ambition is clear: we aim to build a proud “Made in India” brand that the entire world looks up to as a benchmark of excellence. In an industry filled with greenwashing, inflated marketing buzzwords, and hidden compromises, MEET AT EASE stands firmly on radical honesty.</p>
        <ul className="promise-list">
          {PROMISES.map(([title, body]) => (
            <li key={title}><h3 className="serif">{title}</h3><p>{body}</p></li>
          ))}
        </ul>
        <p className="promise-text">India has a millennia-old heritage of producing the world’s finest textiles. We are taking that legacy forward — combining natural Indian fibres and master craftsmanship with contemporary, quiet design to earn your trust on every order.</p>
      </div>
    </section>
  );
}

export function PromiseSeal() {
  return (
    <div className="seal">
      <div className="seal-ring" aria-hidden="true"><span>Made in</span><strong>India</strong></div>
      <div>
        <p className="seal-title">The Promise of Truth</p>
        <p>No gimmick. No lies. Just pure trust and guaranteed quality.</p>
        <Link to="/about?to=promise">Read our promise</Link>
      </div>
    </div>
  );
}
