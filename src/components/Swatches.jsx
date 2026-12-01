import { COLORS } from '../features/catalog/options.ts';

export default function Swatches({ colors, value, onChange, size = 'md' }) {
  return (
    <div className={`swatches swatches-${size}`} role="radiogroup" aria-label="Colour">
      {colors.map((c) => (
        <button
          key={c} type="button" role="radio" aria-checked={value === c} aria-label={COLORS[c].name} title={COLORS[c].name}
          className={`swatch ${value === c ? 'on' : ''}`} style={{ '--sw': COLORS[c].hex }}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChange(c); }}
        />
      ))}
    </div>
  );
}
