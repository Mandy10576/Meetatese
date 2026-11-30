import mark from '../assets/logo-mark.png';
import wordmark from '../assets/logo-wordmark.png';
import full from '../assets/logo-full.png';

// The artwork is used as a CSS mask, so the logo takes the surrounding text colour.
const Art = ({ src, className }) => <span className={`logo-art ${className}`} style={{ '--art': `url("${src}")` }} aria-hidden="true" />;

export default function Logo({ stacked = false }) {
  if (stacked) return <Art src={full} className="logo-full" />;
  return (
    <>
      <Art src={mark} className="logo-mark" />
      <Art src={wordmark} className="logo-word" />
    </>
  );
}
