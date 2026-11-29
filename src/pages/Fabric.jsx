import { Craft, Reviews, ValueBar } from '../components/Sections.jsx';

export default function Fabric() {
  return (
    <>
      <section className="page-head wrap">
        <p className="eyebrow">Our Fabric</p>
        <h1 className="serif">100% Pure European Flax</h1>
        <p className="muted">Everything we make begins with the plant. Here is what that means for how a shirt feels, falls and lasts.</p>
      </section>
      <ValueBar />
      <Craft />
      <Reviews />
    </>
  );
}
