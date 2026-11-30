import { Link } from '../router.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Logo from '../components/Logo.jsx';
import { PromiseBanner } from '../components/Promise.jsx';
import { useEffect } from 'react';

const KEEP = ['100% pure European flax linen', 'Unblended, breathable weaves', 'Pure cotton threads', 'Natural mother-of-pearl shell buttons'];
const LEAVE = ['Synthetic blends', 'Plastic interlinings', 'Hidden shortcuts', 'Loud logos & fleeting trends'];

export default function About({ query }) {
  const to = query?.get('to');
  useEffect(() => {
    if (!to) return;
    const t = setTimeout(() => document.getElementById(to)?.scrollIntoView(), 60);
    return () => clearTimeout(t);
  }, [to]);

  return (
    <div className="about">
      <section className="about-hero">
        <div className="wrap about-hero-in">
          <p className="eyebrow">Our Story</p>
          <h1 className="serif">The Philosophy <em>of Ease</em></h1>
          <p className="about-lede serif">True ease isn’t something you stumble upon; it is something you earn by doing things the right way.</p>
        </div>
        <div className="about-weave" aria-hidden="true"><ProductImage view="weave" color="flax" /></div>
      </section>

      <section className="wrap about-intro">
        <p>In life, peace of mind comes from living with integrity — when there are no hidden shortcuts, no compromises, and nothing to second-guess. When your actions are pure, your conscience is clear, and you move through the world unburdened.</p>
        <p>We founded <strong>MEET AT EASE</strong> on a simple conviction: the clothes closest to your skin should be built by that exact same principle.</p>
      </section>

      <section className="wrap about-split">
        <div className="about-media">
          <ProductImage view="stitch" color="flax" collar="Classic Spread" alt="Mother-of-pearl buttons and cotton stitching on pure linen" />
        </div>
        <div className="about-text">
          <p className="eyebrow">01 — Purity Without Compromise</p>
          <h2 className="serif">Made purely, from the <em>inside out.</em></h2>
          <p>Modern clothing is full of quiet compromises — synthetic blends disguised as luxury, hidden plastic interlinings, and shortcuts taken where you can’t immediately see them. We chose the opposite path.</p>
          <p>Starting with 100% pure European flax linen and expanding into the finest natural fibres, every MEET AT EASE garment is crafted with complete honesty. When a garment is made purely and rightly from the inside out, it breathes effortlessly, softens with time, and never holds you back.</p>
          <div className="keep-leave">
            <div>
              <h3>What we keep</h3>
              <ul>{KEEP.map((k) => <li key={k}>{k}</li>)}</ul>
            </div>
            <div>
              <h3>What we leave out</h3>
              <ul className="struck">{LEAVE.map((k) => <li key={k}>{k}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      <section className="about-mindset">
        <div className="wrap about-mindset-in">
          <p className="eyebrow">02 — Our Ideology &amp; Vision</p>
          <h2 className="serif">Beyond fashion. A mindset of <em>uncompromising quality.</em></h2>
          <p>We are not just selling clothes; we are sharing an ideology, an inspiration, and a conscious way of life.</p>
          <p>MEET AT EASE was born out of a refusal to compromise. In a world full of shortcuts, synthetic fabrics, and mass production, we refuse to adjust.</p>
          <p>We don’t chase “luxury” as a status symbol or shout our identity through loud logos. We believe true wisdom, strength, and superiority lie in silence, calmness, and truthfulness.</p>
          <p>When you wear MEET AT EASE, you aren’t seeking validation from the crowd. You are choosing to stand close to the soil of Mother Earth, aligned with nature, and connected with a community of mindful individuals who believe in goodness, purity, and quiet refinement.</p>
        </div>
      </section>

      <section className="about-meet">
        <div className="wrap about-meet-in">
          <p className="eyebrow">03 — A True Companion</p>
          <p className="meet-word" lang="hi">मीत</p>
          <p className="meet-gloss"><em>Meet</em> · a true friend, a trusted companion</p>
          <p>Derived from the Hindi word <em>Meet</em>, our name is both a personal signature and a promise. Like a good friend, our garments are reliable, unpretentious, and grounded in truth.</p>
          <p>We don’t chase fleeting trends or loud logos. We craft timeless essentials designed to strip away friction — both in how you dress and how you feel.</p>
        </div>
      </section>

      <PromiseBanner />

      <section className="wrap about-close">
        <span className="about-logo" role="img" aria-label="Meet at Ease"><Logo stacked /></span>
        <p className="serif close-quote">“Because when what you wear is pure, and how you live is right, you are always in your element.”</p>
        <p className="signoff">Purely Made. Naturally At Ease.</p>
        <Link to="/shop" className="btn btn-primary">Explore the Linen Collection</Link>
      </section>
    </div>
  );
}
