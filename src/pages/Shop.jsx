import { useEffect, useMemo, useState } from 'react';
import ProductCard from '../components/ProductCard.jsx';
import { Icon } from '../components/Icons.jsx';
import { COLLARS, COLORS, FITS, SIZES, products } from '../data/products.js';

const SORTS = [
  { v: 'featured', label: 'Featured' },
  { v: 'low', label: 'Price: Low to High' },
  { v: 'high', label: 'Price: High to Low' },
  { v: 'new', label: 'Newest' },
];

const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const empty = { sizes: [], colors: [], collars: [], fits: [] };

export default function Shop({ query }) {
  const category = query.get('category');
  const [f, setF] = useState(empty);
  const [sort, setSort] = useState('featured');
  const [panel, setPanel] = useState(false);

  // seed from URL (header links)
  useEffect(() => {
    const c = query.get('collar');
    setF({ ...empty, collars: c ? [c] : [] });
    setSort('featured');
  }, [query.toString()]);

  const list = useMemo(() => {
    let out = products.filter((p) => {
      if (category && p.category !== category) return false;
      if (f.collars.length && !f.collars.includes(p.collar)) return false;
      if (f.fits.length && !f.fits.includes(p.fit)) return false;
      if (f.colors.length && !f.colors.some((c) => p.colors.includes(c))) return false;
      if (f.sizes.length && !f.sizes.some((s) => p.colors.some((c) => p.stock[c][s] > 0))) return false;
      return true;
    });
    if (sort === 'low') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'high') out = [...out].sort((a, b) => b.price - a.price);
    if (sort === 'new') out = [...out].sort((a, b) => b.added - a.added);
    return out;
  }, [f, sort, category]);

  const active = [
    ...f.sizes.map((v) => ({ k: 'sizes', v, label: `Size ${v}` })),
    ...f.colors.map((v) => ({ k: 'colors', v, label: COLORS[v].name })),
    ...f.collars.map((v) => ({ k: 'collars', v, label: v })),
    ...f.fits.map((v) => ({ k: 'fits', v, label: `${v} fit` })),
  ];
  const title = category === 'solid' ? 'Solid Linen' : f.collars.length === 1 ? `${f.collars[0].split(' ')[0]} Collar` : 'All Linen Shirts';
  const colorHint = f.colors[0];

  return (
    <div className="wrap shop">
      <header className="page-head">
        <p className="eyebrow">Shop</p>
        <h1 className="serif">{title}</h1>
        <p className="muted">{list.length} {list.length === 1 ? 'shirt' : 'shirts'} · 100% pure European flax</p>
      </header>

      <div className="filter-bar">
        <button className={`btn btn-outline filter-toggle ${panel ? 'on' : ''}`} aria-expanded={panel} onClick={() => setPanel(!panel)}>
          <Icon name="filter" size={18} /> Filter{active.length > 0 && <span className="count">{active.length}</span>}
        </button>
        <label className="sort">
          <span className="muted">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="shop-body">
      <div className={`filter-panel ${panel ? 'on' : ''}`}>
        <div>
          <div className="filter-grid">
            <fieldset>
              <legend>Size</legend>
              <div className="pills">
                {SIZES.map((s) => <button key={s} className={`pill ${f.sizes.includes(s) ? 'on' : ''}`} aria-pressed={f.sizes.includes(s)} onClick={() => setF({ ...f, sizes: toggle(f.sizes, s) })}>{s}</button>)}
              </div>
            </fieldset>
            <fieldset>
              <legend>Color</legend>
              <div className="pills">
                {Object.entries(COLORS).map(([k, c]) => (
                  <button key={k} className={`pill pill-color ${f.colors.includes(k) ? 'on' : ''}`} aria-pressed={f.colors.includes(k)} onClick={() => setF({ ...f, colors: toggle(f.colors, k) })}>
                    <i style={{ background: c.hex }} />{c.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Collar Style</legend>
              <div className="pills">
                {COLLARS.map((c) => <button key={c} className={`pill ${f.collars.includes(c) ? 'on' : ''}`} aria-pressed={f.collars.includes(c)} onClick={() => setF({ ...f, collars: toggle(f.collars, c) })}>{c}</button>)}
              </div>
            </fieldset>
            <fieldset>
              <legend>Fit</legend>
              <div className="pills">
                {FITS.map((c) => <button key={c} className={`pill ${f.fits.includes(c) ? 'on' : ''}`} aria-pressed={f.fits.includes(c)} onClick={() => setF({ ...f, fits: toggle(f.fits, c) })}>{c}</button>)}
              </div>
            </fieldset>
          </div>
        </div>
      </div>

      <div className="shop-main">
      {active.length > 0 && (
        <div className="chips">
          {active.map((a) => (
            <button key={a.k + a.v} className="chip" onClick={() => setF({ ...f, [a.k]: f[a.k].filter((x) => x !== a.v) })}>{a.label} <Icon name="close" size={13} /></button>
          ))}
          <button className="link-btn" onClick={() => setF(empty)}>Clear all</button>
        </div>
      )}

      {list.length === 0 ? (
        <div className="empty center">
          <p className="serif">No shirts match those filters.</p>
          <button className="btn btn-outline" onClick={() => setF(empty)}>Clear filters</button>
        </div>
      ) : (
        <div className="grid">
          {list.map((p) => <ProductCard key={p.id + (colorHint || '')} product={p} initialColor={colorHint} />)}
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
