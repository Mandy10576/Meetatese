import { useState } from 'react';
import { SIZES, measurements } from '../data/products.js';
import { POLICY } from '../data/policy.js';
import { Icon } from './Icons.jsx';
import { useEscape, useScrollLock } from '../hooks.js';

// Rows of the size chart, in the same order as the printed chart.
// The letter matches the line on the shirt drawing.
const ROWS = [
  { key: 'Length', label: 'Length', mark: 'A', how: 'From the highest point of the shoulder, next to the collar, straight down to the hem.' },
  { key: 'Chest', label: 'Chest', mark: 'B', how: 'All the way around the chest, just below the armholes (full circumference).' },
  { key: 'Shoulder', label: 'Shoulder', mark: 'C', how: 'Across the back, from one shoulder seam to the other.' },
  { key: 'Sleeve', label: 'Sleeve length', mark: 'D', how: 'From the shoulder seam down to the end of the cuff.' },
];

// Simple full-sleeve shirt with the four measuring lines.
function ShirtDiagram() {
  const Mark = ({ x, y, t }) => (
    <g className="sg-mark">
      <circle cx={x} cy={y} r="8" />
      <text x={x} y={y + 3.5} textAnchor="middle">{t}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 240 262" role="img" aria-label="Shirt drawing showing where each measurement is taken">
      <g className="sg-shirt">
        <path d="M100 30 L62 44 L22 206 L42 212 L68 112 L70 240 Q120 250 170 240 L172 112 L198 212 L218 206 L178 44 L140 30 Q120 40 100 30 Z" />
        <path d="M100 30 L111 52 L120 42 L129 52 L140 30" />
        <path d="M120 44 V246" />
        <path d="M25 194 L45 200 M195 200 L215 194" />
        {[72, 104, 136, 168, 200, 228].map((y) => <circle key={y} cx="124" cy={y} r="1.8" />)}
      </g>
      <g className="sg-lines">
        <path d="M152 34 V238 M147 34 H157 M147 238 H157" />
        <path d="M70 118 H170 M70 113 V123 M170 113 V123" />
        <path d="M63 60 H177 M63 55 V65 M177 55 V65" />
        <path d="M188 44 L228 202 M183 45 L193 43 M223 203 L233 201" />
      </g>
      <Mark x={152} y={150} t="A" />
      <Mark x={92} y={118} t="B" />
      <Mark x={84} y={60} t="C" />
      <Mark x={210} y={128} t="D" />
    </svg>
  );
}

export default function SizeGuideModal({ open, onClose, selectedSize }) {
  const [unit, setUnit] = useState('in');
  const [tab, setTab] = useState('chart');
  useScrollLock(open);
  useEscape(open, onClose);
  const fmt = (v) => (unit === 'in' ? v : Math.round(v * 2.54 * 10) / 10);
  const sizes = SIZES.filter((s) => measurements[s]);
  const missing = SIZES.filter((s) => !measurements[s]);
  const ask = POLICY.whatsapp
    ? `https://wa.me/${POLICY.whatsapp}?text=${encodeURIComponent('Hello Meet at Ease, I need help choosing my shirt size.')}`
    : null;

  return (
    <div className={`modal ${open ? 'on' : ''}`} aria-hidden={!open}>
      <div className="modal-scrim" onClick={onClose} />
      <div className="modal-card sg-card" role="dialog" aria-modal="true" aria-label="Size guide">
        <button className="icon-btn modal-close" aria-label="Close size guide" onClick={onClose}><Icon name="close" /></button>

        <div className="sg-tabs" role="tablist" aria-label="Size guide">
          <button role="tab" aria-selected={tab === 'chart'} className={tab === 'chart' ? 'on' : ''} onClick={() => setTab('chart')}>Size chart</button>
          <button role="tab" aria-selected={tab === 'how'} className={tab === 'how' ? 'on' : ''} onClick={() => setTab('how')}>How to measure</button>
        </div>

        <p className="sg-intro">Pure linen full-sleeve shirt. These are measurements of the shirt itself, not of your body.</p>

        <div className="sg-grid">
          <div className="sg-main">
            {tab === 'chart' ? (
              <>
                <div className="sg-bar">
                  <h2 className="sg-title">Size chart</h2>
                  <div className="seg" role="group" aria-label="Units">
                    <button className={unit === 'in' ? 'on' : ''} aria-pressed={unit === 'in'} onClick={() => setUnit('in')}>Inches</button>
                    <button className={unit === 'cm' ? 'on' : ''} aria-pressed={unit === 'cm'} onClick={() => setUnit('cm')}>CM</button>
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="sg-table">
                    <thead>
                      <tr>
                        <th scope="col">Size</th>
                        {sizes.map((s) => <th scope="col" key={s} className={s === selectedSize ? 'sel' : ''}>{s}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {ROWS.map((r) => (
                        <tr key={r.key}>
                          <th scope="row"><span className="sg-key">{r.mark}</span>{r.label}</th>
                          {sizes.map((s) => <td key={s} className={s === selectedSize ? 'sel' : ''}>{fmt(measurements[s][r.key])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="sg-note">All measurements are in {unit === 'in' ? 'inches' : 'centimetres'}. Chest is the full measurement all the way around. Please allow ±0.5″ (about 1 cm), as pure linen is a natural fabric.</p>
                {missing.length > 0 && (
                  <p className="sg-note">Need {missing.join(', ')} measurements? {ask ? <a href={ask} target="_blank" rel="noreferrer">Message us on WhatsApp</a> : 'Contact us'} and we will share them.</p>
                )}
              </>
            ) : (
              <>
                <h2 className="sg-title">How to measure</h2>
                <ol className="sg-how">
                  {ROWS.map((r) => (
                    <li key={r.key}><span className="sg-key">{r.mark}</span><div><strong>{r.label}</strong><p>{r.how}</p></div></li>
                  ))}
                </ol>
                <div className="sg-tip">
                  <p><strong>Easiest way to choose:</strong> lay a shirt that fits you well flat on a table, measure it the same way, and pick the closest size.</p>
                  <p><strong>Between two sizes?</strong> Linen softens and relaxes with wear. Choose the smaller size for a neater fit, or the larger for an easy, relaxed fall.</p>
                  {ask && <p>Still unsure? <a href={ask} target="_blank" rel="noreferrer">Message us on WhatsApp</a> and we will help you pick.</p>}
                </div>
              </>
            )}
          </div>

          <figure className="sg-fig">
            <ShirtDiagram />
          </figure>
        </div>
      </div>
    </div>
  );
}
