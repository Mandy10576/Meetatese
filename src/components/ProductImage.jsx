import { useId } from 'react';
import { COLORS, VIEW_LABELS } from '../data/products.js';

// Placeholder "photography": procedurally drawn linen shirts with real fabric-like slub texture.
// Replace <ProductImage/> usages with <img src=...> when real shoots are available.

const CROPS = {
  model: '0 0 400 500',
  weave: '0 0 400 500',
  collar: '105 45 190 237.5',
  drape: '70 250 260 325',
  stitch: '140 175 120 150',
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

export default function ProductImage({ color = 'flax', collar = 'Classic Spread', view = 'model', pattern, className = '', alt }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hex = COLORS[color]?.hex ?? '#D8C9AA';
  const dark = shade(hex, -0.18);
  const darker = shade(hex, -0.32);
  const light = shade(hex, 0.22);
  const isLight = (parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)) / 3 > 190;
  const mandarin = collar === 'Mandarin';
  const stripe = pattern === 'stripe';
  const herring = pattern === 'herringbone';

  const filters = (
    <defs>
      <filter id={`h${uid}`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02 0.9" numOctaves="3" seed="4" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <filter id={`v${uid}`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.02" numOctaves="3" seed="9" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <filter id={`s${uid}`} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#F4EEE3" /><stop offset="1" stopColor="#E4DACB" />
      </linearGradient>
      <linearGradient id={`sh${uid}`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity=".22" />
        <stop offset=".18" stopColor="#000" stopOpacity="0" />
        <stop offset=".55" stopColor="#fff" stopOpacity=".1" />
        <stop offset=".85" stopColor="#000" stopOpacity=".02" />
        <stop offset="1" stopColor="#000" stopOpacity=".2" />
      </linearGradient>
      <pattern id={`st${uid}`} width="26" height="10" patternUnits="userSpaceOnUse">
        <rect width="26" height="10" fill="none" />
        <rect width="3" height="10" fill={isLight ? '#27324A' : '#F5F2EB'} opacity=".55" />
      </pattern>
      <pattern id={`hb${uid}`} width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M0 14L7 7 0 0M14 14L7 7l7-7" stroke={darker} strokeWidth="1.2" fill="none" opacity=".4" />
      </pattern>
      <clipPath id={`c${uid}`}>
        <path d="M150 70L110 85L104 450Q200 464 296 450L290 85L250 70Q200 112 150 70Z" />
        <path d="M110 85L62 108L34 335L78 345L106 175Z" />
        <path d="M290 85L338 108L366 335L322 345L294 175Z" />
        <path d="M34 335L78 345L74 372L30 362Z" />
        <path d="M366 335L322 345L326 372L370 362Z" />
        {mandarin ? (
          <path d="M148 64Q200 92 252 64L256 90Q200 120 144 90Z" />
        ) : (
          <>
            <path d="M146 66L200 114L168 136L122 84Z" />
            <path d="M254 66L200 114L232 136L278 84Z" />
          </>
        )}
      </clipPath>
    </defs>
  );

  const texture = (
    <>
      <rect x="-200" y="-200" width="800" height="1000" filter={`url(#h${uid})`} style={{ mixBlendMode: 'multiply' }} opacity={isLight ? 0.2 : 0.38} />
      <rect x="-200" y="-200" width="800" height="1000" filter={`url(#v${uid})`} style={{ mixBlendMode: 'multiply' }} opacity={isLight ? 0.14 : 0.3} />
    </>
  );

  if (view === 'weave') {
    return (
      <svg className={`pimg ${className}`} viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt || `${COLORS[color]?.name} ${VIEW_LABELS.weave}`}>
        {filters}
        <rect x="-200" y="-200" width="800" height="1000" fill={hex} />
        {stripe && <rect x="-200" y="-200" width="800" height="1000" fill={`url(#st${uid})`} />}
        {herring && <rect x="-200" y="-200" width="800" height="1000" fill={`url(#hb${uid})`} />}
        <g transform="scale(1.9) translate(-60 -40)">{texture}</g>
        <g transform="scale(4) translate(-100 -80)" opacity=".9">{texture}</g>
        <path d="M-50 120 Q200 60 450 140 L450 150 Q200 80 -50 130Z" fill="#000" opacity=".07" />
        <path d="M-50 330 Q200 290 450 350 L450 372 Q200 316 -50 352Z" fill="#fff" opacity=".1" />
        <rect x="-200" y="-200" width="800" height="1000" fill={`url(#sh${uid})`} />
      </svg>
    );
  }

  return (
    <svg className={`pimg ${className}`} viewBox={CROPS[view] || CROPS.model} preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt || `${COLORS[color]?.name} linen shirt — ${VIEW_LABELS[view]}`}>
      {filters}
      <rect x="-200" y="-200" width="800" height="1000" fill={`url(#bg${uid})`} />
      {/* sunlight through a window */}
      <g opacity=".55">
        <polygon points="260,-40 330,-40 120,560 30,560" fill="#fff" opacity=".35" />
        <polygon points="350,-40 400,-40 230,560 170,560" fill="#fff" opacity=".22" />
      </g>
      {/* soft ground shadow */}
      <ellipse cx="205" cy="478" rx="125" ry="12" fill="#6b5a40" opacity=".18" filter={`url(#s${uid})`} />
      {/* hanger */}
      <path d="M200 40v18M200 40q0-10 10-10" stroke="#8f8571" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity={view === 'model' ? 1 : 0} />

      <g>
        <g clipPath={`url(#c${uid})`}>
          <rect x="0" y="0" width="400" height="500" fill={hex} />
          {stripe && <rect x="0" y="0" width="400" height="500" fill={`url(#st${uid})`} />}
          {herring && <rect x="0" y="0" width="400" height="500" fill={`url(#hb${uid})`} />}
          {texture}
          <rect x="0" y="0" width="400" height="500" fill={`url(#sh${uid})`} />
          {/* folds */}
          <path d="M132 150Q150 300 128 448" stroke="#000" strokeOpacity=".09" strokeWidth="10" fill="none" filter={`url(#s${uid})`} />
          <path d="M262 160Q248 300 270 450" stroke="#000" strokeOpacity=".1" strokeWidth="12" fill="none" filter={`url(#s${uid})`} />
          <path d="M160 190Q172 300 160 440" stroke={light} strokeOpacity=".55" strokeWidth="7" fill="none" filter={`url(#s${uid})`} />
          <path d="M232 240Q222 330 238 440" stroke={light} strokeOpacity=".4" strokeWidth="6" fill="none" filter={`url(#s${uid})`} />
          <path d="M70 140Q60 240 52 330" stroke="#000" strokeOpacity=".1" strokeWidth="9" fill="none" filter={`url(#s${uid})`} />
          <path d="M350 140Q362 240 350 330" stroke="#000" strokeOpacity=".1" strokeWidth="9" fill="none" filter={`url(#s${uid})`} />
          <path d="M104 450Q200 464 296 450L296 500 104 500Z" fill="#000" opacity=".08" />
        </g>

        {/* seams & stitching */}
        <g fill="none" stroke={isLight ? darker : light} strokeOpacity=".7" strokeWidth="1.1" strokeDasharray="3 2.4">
          <path d="M110 87L106 175" />
          <path d="M290 87L294 175" />
          <path d="M191 100V456M209 100V456" strokeOpacity=".55" />
          <path d="M34 334L78 344M366 334L322 344" />
          <path d="M104 449Q200 463 296 449" strokeOpacity=".5" />
        </g>
        {/* neck inner shadow */}
        <path d="M150 70Q200 112 250 70L244 76Q200 108 156 76Z" fill={darker} opacity=".6" />
        {/* collar */}
        {mandarin ? (
          <g>
            <path d="M148 64Q200 92 252 64L256 90Q200 120 144 90Z" fill={hex} stroke={dark} strokeWidth="1.2" />
            <path d="M148 64Q200 92 252 64L256 90Q200 120 144 90Z" fill={`url(#sh${uid})`} />
            <path d="M152 70Q200 97 248 70M150 84Q200 112 250 84" fill="none" stroke={isLight ? darker : light} strokeOpacity=".7" strokeWidth="1" strokeDasharray="3 2.4" />
          </g>
        ) : (
          <g>
            <path d="M146 66L200 114L168 136L122 84Z" fill={hex} stroke={dark} strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M254 66L200 114L232 136L278 84Z" fill={hex} stroke={dark} strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M146 66L200 114L168 136L122 84Z" fill="#000" opacity=".05" />
            <path d="M150 71L198 112M250 71L202 112" fill="none" stroke={isLight ? darker : light} strokeOpacity=".6" strokeWidth="1" strokeDasharray="3 2.4" />
          </g>
        )}
        {/* cuffs */}
        <path d="M34 335L78 345L74 372L30 362Z" fill={hex} stroke={dark} strokeWidth="1" />
        <path d="M366 335L322 345L326 372L370 362Z" fill={hex} stroke={dark} strokeWidth="1" />
        {/* buttons */}
        {[mandarin ? 108 : 150, 190, 244, 298, 352, 406].map((y, i) => (
          <g key={i}>
            <circle cx="200" cy={y} r="5.6" fill="#EDE5D3" stroke="#B8AB92" strokeWidth=".8" />
            <circle cx="198.2" cy={y - 1.2} r=".8" fill="#9a8d75" /><circle cx="201.8" cy={y - 1.2} r=".8" fill="#9a8d75" />
            <circle cx="198.2" cy={y + 1.6} r=".8" fill="#9a8d75" /><circle cx="201.8" cy={y + 1.6} r=".8" fill="#9a8d75" />
          </g>
        ))}
        <circle cx="52" cy="352" r="4" fill="#EDE5D3" stroke="#B8AB92" strokeWidth=".8" />
        <circle cx="348" cy="352" r="4" fill="#EDE5D3" stroke="#B8AB92" strokeWidth=".8" />
      </g>
    </svg>
  );
}
