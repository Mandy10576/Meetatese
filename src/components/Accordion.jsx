import { useState } from 'react';
import { Icon } from './Icons.jsx';

export default function Accordion({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="accordion">
      {items.map((it, i) => (
        <div key={it.title} className={`acc-item ${open === i ? 'on' : ''}`}>
          <h3>
            <button aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
              {it.title}<Icon name="chevron" size={18} />
            </button>
          </h3>
          <div className="acc-panel"><div><div className="acc-content">{it.content}</div></div></div>
        </div>
      ))}
    </div>
  );
}
