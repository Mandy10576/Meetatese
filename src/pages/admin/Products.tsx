import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listProducts } from '../../features/admin/api';
import { imageUrl } from '../../features/catalog/api';
import { Loading } from '../../components/admin/common';
import { formatINR } from '../../data/products.js';
import { Link } from '../../router.jsx';

export default function Products() {
  const query = useQuery({ queryKey: ['admin', 'products'], queryFn: listProducts });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const shown = (query.data ?? []).filter(
    (p) => (!status || p.status === status) && `${p.name} ${p.slug} ${p.category?.name ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <div className="admin-head">
        <h1 className="serif">Products</h1>
        <Link to="/admin/products/new" className="btn btn-primary">Add product</Link>
      </div>
      <div className="admin-filters">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" aria-label="Search products" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>
      <Loading query={query}>
        {shown.length === 0 ? <p className="muted">{query.data?.length ? 'No products match.' : 'No products yet.'}</p> : (
          <ul className="rows">
            {shown.map((p) => {
              const variants = p.product_variants.filter((v) => v.is_active);
              const stock = variants.reduce((n, v) => n + v.stock_quantity - v.reserved_quantity, 0);
              const image = [...p.product_images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
              return (
                <li key={p.id}>
                  <Link to={`/admin/products/${p.id}`} className="product-row">
                    <span className="thumb">{image && <img src={imageUrl(image.storage_path)} alt="" loading="lazy" />}</span>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.category?.name ?? 'No category'} · {variants.length} variants · {stock} in stock
                        {variants.length > 0 && ` · from ${formatINR(Math.min(...variants.map((v) => Number(v.price))))}`}
                      </small>
                    </span>
                    <span className={`pill-status ${p.status === 'active' ? 'live' : ''}`}>{p.status}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Loading>
    </>
  );
}
