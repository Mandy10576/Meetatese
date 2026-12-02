import { useWishlist } from '../features/wishlist/WishlistContext';
import { useCatalog, CatalogGate } from '../features/catalog/CatalogContext';
import { useAuth } from '../features/auth/AuthContext';
import ProductCard from '../components/ProductCard.jsx';
import { Link } from '../router.jsx';

function List() {
  const { ids } = useWishlist();
  const { products } = useCatalog();
  const { user } = useAuth();
  // Products that are no longer on sale quietly drop out of the list.
  const saved = products.filter((p) => ids.includes(p.id));

  return (
    <div className="wrap shop">
      <header className="page-head">
        <p className="eyebrow">Saved for later</p>
        <h1 className="serif">Wishlist</h1>
        <p className="muted" aria-live="polite">{saved.length} {saved.length === 1 ? 'shirt' : 'shirts'}</p>
      </header>
      {!user && saved.length > 0 && (
        <p className="alert alert-ok">This list is saved in this browser. <Link to="/login?next=/wishlist"><u>Sign in</u></Link> to keep it on every device.</p>
      )}
      {saved.length === 0 ? (
        <div className="empty center">
          <p className="serif">Nothing saved yet.</p>
          <p className="muted">Tap the heart on any shirt to keep it here.</p>
          <Link to="/shop" className="btn btn-primary">Browse the collection</Link>
        </div>
      ) : (
        <div className="grid wishlist-grid">
          {saved.map((p) => <ProductCard key={String(p.id)} product={p} />)}
        </div>
      )}
    </div>
  );
}

export default function Wishlist() {
  return <CatalogGate><List /></CatalogGate>;
}
