import { useEffect, type ReactNode } from 'react';
import { useAuth } from '../features/auth/AuthContext';
import { Link } from '../router.jsx';
import { StatusPage } from '../features/auth/ui';
import { redirect, safeNext } from './navigation';

/** Pages that need a signed-in user, and optionally a staff role. */
export function RequireAuth({ path, staff = false, loginPath = '/login', children }: { path: string; staff?: boolean; loginPath?: string; children: ReactNode }) {
  const { configured, loading, user, isStaff, accountError, refreshAccount } = useAuth();
  const signedOut = configured && !loading && !user;

  useEffect(() => {
    if (signedOut) redirect(`${loginPath}?next=${path}`);
  }, [signedOut, path, loginPath]);

  if (!configured) return <StatusPage title="Accounts are unavailable" text="Sign-in is not configured on this site yet." />;
  if (loading || !user) return <StatusPage title="One moment…" busy />;
  if (accountError) {
    return (
      <StatusPage title="Something went wrong" text={accountError}>
        <button className="btn btn-primary" onClick={() => void refreshAccount()}>Try again</button>
      </StatusPage>
    );
  }
  if (staff && !isStaff) {
    return (
      <StatusPage title="Access restricted" text="This area is only for Meet at Ease staff.">
        <Link to="/account" className="btn btn-outline">Back to my account</Link>
      </StatusPage>
    );
  }
  return <>{children}</>;
}

/** Login and signup: send signed-in users onwards. */
export function GuestOnly({ next, children }: { next: string | null; children: ReactNode }) {
  const { loading, user } = useAuth();
  useEffect(() => {
    if (!loading && user) redirect(safeNext(next));
  }, [loading, user, next]);
  if (user) return <StatusPage title="Signing you in…" busy />;
  return <>{children}</>;
}
