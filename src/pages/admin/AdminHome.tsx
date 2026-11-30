import { useAuth } from '../../features/auth/AuthContext';
import { Link } from '../../router.jsx';

/** Entry point for staff. Management screens arrive with later phases. */
export default function AdminHome() {
  const { profile, user, isAdmin } = useAuth();
  return (
    <div className="wrap auth">
      <div className="auth-card auth-status">
        <p className="eyebrow">Staff area</p>
        <h1 className="serif">Welcome, {profile?.full_name || user?.email}</h1>
        <span className="role-tag">{isAdmin ? 'Administrator' : 'Staff'}</span>
        <p className="muted">Your access is verified. Product, inventory and order management will appear here as they are built.</p>
        <Link to="/account" className="btn btn-outline">Back to my account</Link>
      </div>
    </div>
  );
}
