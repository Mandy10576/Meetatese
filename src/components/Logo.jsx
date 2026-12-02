import wordmark from '../assets/logo-wordmark.png';
import fullText from '../assets/logo-full-text.png';
import figure from '../assets/logo-mark-colour.png';

// The lettering is a CSS mask, so it takes the surrounding text colour. The figure keeps its own colours.
const Art = ({ src, className }) => <span className={`logo-art ${className}`} style={{ '--art': `url("${src}")` }} aria-hidden="true" />;

export default function Logo({ stacked = false }) {
  if (stacked) {
    return (
      <span className="logo-stack">
        <Art src={fullText} className="logo-full" />
        <img src={figure} alt="" aria-hidden="true" className="logo-figure" />
      </span>
    );
  }
  return (
    <>
      <img src={figure} alt="" aria-hidden="true" className="logo-mark" />
      <Art src={wordmark} className="logo-word" />
    </>
  );
}
