import wordmark from '../assets/logo-wordmark.png';
import stackedWordmark from '../assets/logo-stacked.png';

/**
 * The brand name with its TM sign: on one line, or `stacked` as MEET / AT / EASE.
 * Takes the text colour around it; each place sets --logo-w.
 */
export default function Logo({ stacked = false }) {
  return (
    <span className={`logo-line ${stacked ? 'logo-stacked' : ''}`} aria-hidden="true">
      <span className="logo-word" style={{ '--art': `url("${stacked ? stackedWordmark : wordmark}")` }} />
      <span className="logo-tm">TM</span>
    </span>
  );
}
