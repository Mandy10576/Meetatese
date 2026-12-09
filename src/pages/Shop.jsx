import { useEffect, useMemo, useState } from 'react';
import ProductCard from '../components/ProductCard.jsx';
import { Icon } from '../components/Icons.jsx';
import { useCatalog } from '../features/catalog/CatalogContext.tsx';
import { COLORS, sortSizes } from '../features/catalog/options.ts';
import { searchScore } from '../features/catalog/search.ts';
import { formatINR } from '../data/products.js';

const PAGE_SIZE = 12;
const SORTS = [
  { v: 'featured', label: 'Featured' },
  { v: 'low', label: 'Price: Low to High' },
  { v: 'high', label: 'Price: High to Low' },
  { v: 'new', label: 'Newest' },
];

const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const empty = { categories: [], brands: [], sizes: [], colors: [], collars: [], fits: [], min: '', max: '' };
const unique = (list) => [...new Map(list.filter(([k]) => k)).entries()];

function Group({ legend, options, selected, onToggle, colour }) {
  if (options.length === 0) return null;
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="pills">
        {options.map(([value, label]) => (
          <button key={value} type="button" className={`pill ${colour ? 'pill-color' : ''} ${selected.includes(value) ? 'on' : ''}`} aria-pressed={selected.includes(value)} onClick={() => onToggle(value)}>
            {colour && <i style={{ background: COLORS[value]?.hex }} />}{label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Shop({ query }) {
  const { products } = useCatalog();
  const [f, setF] = useState(empty);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [panel, setPanel] = useState(false);
  const [page, setPage] = useState(1);
  const queryKey = query.toString();

  const options = useMemo(() => ({
    categories: unique(products.map((p) => [p.category, p.categoryName])),
    brands: unique(products.map((p) => [p.brand, p.brandName])),
    sizes: sortSizes(products.flatMap((p) => p.sizes)).map((s) => [s, s]),
    colors: [...new Set(products.flatMap((p) => p.colors))].map((c) => [c, COLORS[c]?.name ?? c]),
    collars: unique(products.map((p) => [p.collar, p.collar])),
    fits: unique(products.map((p) => [p.fit, p.fit])),
  }), [products]);

  // Seed from the address bar (header and footer links).
  useEffect(() => {
    const collar = query.get('collar');
    const category = query.get('category');
    // "solid" in a link also matches a category such as "solid-linen".
    const matched = category
      ? options.categories.map(([slug]) => slug).filter((s) => s === category || s.startsWith(`${category}-`))
      : [];
    setF({ ...empty, collars: collar ? [collar] : [], categories: category ? (matched.length ? matched : [category]) : [] });
    setSearch(query.get('q') ?? '');
    setSort('featured');
    setPage(1);
  }, [queryKey]);

  const list = useMemo(() => {
    const min = f.min === '' ? 0 : Number(f.min);
    const max = f.max === '' ? Infinity : Number(f.max);
    const scores = new Map(search.trim() ? products.map((p) => [p.id, searchScore(p, search)]) : []);
    const out = products.filter((p) => {
      if (search.trim() && !scores.get(p.id)) return false;
      if (f.categories.length && !f.categories.includes(p.category)) return false;
      if (f.brands.length && !f.brands.includes(p.brand)) return false;
      if (f.collars.length && !f.collars.includes(p.collar)) return false;
      if (f.fits.length && !f.fits.includes(p.fit)) return false;
      // Size, colour and price must all be true of the same variant.
      if (f.colors.length || f.sizes.length || f.min !== '' || f.max !== '') {
        return p.colors.some((c) =>
          (!f.colors.length || f.colors.includes(c)) &&
          Object.entries(p.variants[c]).some(([size, v]) =>
            (!f.sizes.length || (f.sizes.includes(size) && v.available > 0)) && v.price >= min && v.price <= max));
      }
      return true;
    });
    if (sort === 'low') out.sort((a, b) => a.price - b.price);
    else if (sort === 'high') out.sort((a, b) => b.price - a.price);
    else if (sort === 'new') out.sort((a, b) => b.added - a.added);
    // Best search matches first, then featured.
    else out.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) || Number(b.featured) - Number(a.featured));
    return out;
  }, [products, f, search, sort]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const turn = (n) => { setPage(n); window.scrollTo({ top: 0 }); };

  // Any change of filter, search or sort goes back to the first page.
  const filter = (next) => { setF(next); setPage(1); };

  const labelOf = (group, value) => options[group].find(([k]) => k === value)?.[1] ?? value;
  const active = [
    ...['categories', 'brands', 'colors', 'collars'].flatMap((k) => f[k].map((v) => ({ k, v, label: labelOf(k, v) }))),
    ...f.sizes.map((v) => ({ k: 'sizes', v, label: `Size ${v}` })),
    ...f.fits.map((v) => ({ k: 'fits', v, label: `${v} fit` })),
    ...(f.min !== '' ? [{ k: 'min', label: `From ${formatINR(Number(f.min))}` }] : []),
    ...(f.max !== '' ? [{ k: 'max', label: `Up to ${formatINR(Number(f.max))}` }] : []),
  ];
  const remove = (a) => filter({ ...f, [a.k]: a.v === undefined ? '' : f[a.k].filter((x) => x !== a.v) });
  const clear = () => { filter(empty); setSearch(''); };
  const title = f.categories.length === 1 ? labelOf('categories', f.categories[0]) : f.collars.length === 1 ? `${f.collars[0].split(' ')[0]} Collar` : 'All Linen Shirts';
  const colorHint = f.colors[0];
  const group = (key, legend, extra) => (
    <Group legend={legend} options={options[key]} selected={f[key]} onToggle={(v) => filter({ ...f, [key]: toggle(f[key], v) })} {...extra} />
  );

  return (
    <div className="wrap shop">
      <header className="page-head">
        <p className="eyebrow">Shop</p>
        <h1 className="serif">{title}</h1>
        <p className="muted" aria-live="polite">{list.length} {list.length === 1 ? 'shirt' : 'shirts'}</p>
      </header>

      <label className="shop-search">
        <Icon name="search" size={18} />
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search shirts" aria-label="Search shirts" />
      </label>

      <div className="filter-bar">
        <button className={`btn btn-outline filter-toggle ${panel ? 'on' : ''}`} aria-expanded={panel} onClick={() => setPanel(!panel)}>
          <Icon name="filter" size={18} /> Filter{active.length > 0 && <span className="count">{active.length}</span>}
        </button>
        <label className="sort">
          <span className="muted">Sort by</span>
          <select aria-label="Sort by" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="shop-body">
        <div className={`filter-panel ${panel ? 'on' : ''}`}>
          <div>
            <div className="filter-grid">
              {group('categories', 'Category')}
              {group('brands', 'Brand')}
              {group('sizes', 'Size')}
              {group('colors', 'Color', { colour: true })}
              {group('collars', 'Collar Style')}
              {group('fits', 'Fit')}
              <fieldset>
                <legend>Price (₹)</legend>
                <div className="price-range">
                  <input type="number" inputMode="numeric" min="0" placeholder="Min" aria-label="Minimum price" value={f.min} onChange={(e) => filter({ ...f, min: e.target.value })} />
                  <span aria-hidden="true">–</span>
                  <input type="number" inputMode="numeric" min="0" placeholder="Max" aria-label="Maximum price" value={f.max} onChange={(e) => filter({ ...f, max: e.target.value })} />
                </div>
              </fieldset>
            </div>
          </div>
        </div>

        <div className="shop-main">
          {active.length > 0 && (
            <div className="chips">
              {active.map((a) => (
                <button key={a.k + a.v} className="chip" onClick={() => remove(a)}>{a.label} <Icon name="close" size={13} /></button>
              ))}
              <button className="link-btn" onClick={clear}>Clear all</button>
            </div>
          )}

          {list.length === 0 ? (
            <div className="empty center">
              <p className="serif">No shirts match your search.</p>
              <button className="btn btn-outline" onClick={clear}>Clear filters</button>
            </div>
          ) : (
            <>
              <div className="grid">
                {shown.map((p) => <ProductCard key={p.id + (colorHint || '')} product={p} initialColor={colorHint} />)}
              </div>
              {pages > 1 && (
                <nav className="pager" aria-label="Pages">
                  <button className="btn btn-outline" disabled={current === 1} onClick={() => turn(current - 1)}>Previous</button>
                  <span>Page {current} of {pages}</span>
                  <button className="btn btn-outline" disabled={current === pages} onClick={() => turn(current + 1)}>Next</button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
