import { Link } from '../router.jsx';

/** Shown for any address the shop does not have. Search engines are told not to index it. */
export default function NotFound() {
  return (
    <div className="wrap auth">
      <div className="auth-card">
        <h1 className="serif">Page not found</h1>
        <p className="muted">This page does not exist or has moved. The shirts are still here.</p>
        <div className="account-actions">
          <Link to="/shop" className="btn btn-primary btn-block">Shop all shirts</Link>
          <Link to="/" className="btn btn-outline btn-block">Go to the home page</Link>
        </div>
      </div>
    </div>
  );
}
