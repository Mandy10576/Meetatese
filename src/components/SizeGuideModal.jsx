import { useState } from 'react';
import { SIZES, measurements } from '../data/products.js';
import { Icon } from './Icons.jsx';
import { useEscape, useScrollLock } from '../hooks.js';

export default function SizeGuideModal({ open, onClose, selectedSize }) {
  const [unit, setUnit] = useState('in');
  useScrollLock(open);
  useEscape(open, onClose);
  const fmt = (v) => (unit === 'in' ? v : Math.round(v * 2.54 * 10) / 10);

  return (
    <div className={`modal ${open ? 'on' : ''}`} aria-hidden={!open}>
      <div className="modal-scrim" onClick={onClose} />
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Size and fit guide">
        <button className="icon-btn modal-close" aria-label="Close size guide" onClick={onClose}><Icon name="close" /></button>
        <h2 className="serif">Size &amp; Fit Guide</h2>
        <p className="muted">Garment measurements, taken flat. Linen relaxes with wear — if you’re between sizes, choose the smaller for a tailored drape, the larger for an easy fall.</p>

        <div className="seg" role="group" aria-label="Units">
          <button className={unit === 'in' ? 'on' : ''} onClick={() => setUnit('in')}>Inches</button>
          <button className={unit === 'cm' ? 'on' : ''} onClick={() => setUnit('cm')}>CM</button>
        </div>

        <div className="table-wrap">
          <table>
            <thead><tr><th>Size</th><th>Chest</th><th>Shoulder</th><th>Sleeve</th><th>Length</th></tr></thead>
            <tbody>
              {SIZES.map((s) => (
                <tr key={s} className={s === selectedSize ? 'sel' : ''}>
                  <th scope="row">{s}</th>
                  {['Chest', 'Shoulder', 'Sleeve', 'Length'].map((k) => <td key={k}>{fmt(measurements[s][k])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="model-ref">
          <strong>Model reference</strong>
          <p>Our model is 5′10″ (178 cm), 74 kg, and wears size <strong>L</strong> for a relaxed fit. Chest 38″, waist 32″.</p>
        </div>
      </div>
    </div>
  );
}
