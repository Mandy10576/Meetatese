import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../../lib/supabase/client';
import { loginSchema, type LoginValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, Field, SubmitButton } from '../../features/auth/ui';
import { useAuth } from '../../features/auth/AuthContext';
import { redirect, safeNext } from '../../routes/navigation';
import { Link, useRoute } from '../../router.jsx';
import Logo from '../../components/Logo.jsx';

const NO_ACCESS = 'This account does not have admin access. Customers sign in on the shop.';

/** Sign-in for the admin panel. Separate from the shop's sign-in, and without its menus. */
export default function AdminLogin() {
  const { query } = useRoute();
  const next = query.get('next');
  const { configured, loading, user, isStaff, signOut } = useAuth();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  const [message, setMessage] = useState<string | null>(null);
  const [signedInHere, setSignedInHere] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    if (isStaff) {
      redirect(next?.startsWith('/admin/') ? safeNext(next) : '/admin');
    } else if (signedInHere) {
      // A customer account was used here: do not leave it half signed in to the staff area.
      setSignedInHere(false);
      void signOut();
      setMessage(NO_ACCESS);
    }
  }, [loading, user, isStaff, signedInHere, next, signOut]);

  const submit = handleSubmit(async (values) => {
    if (!supabase) return;
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) setMessage(authMessage(error));
    else setSignedInHere(true);
  });

  const customer = Boolean(user) && !loading && !isStaff && !signedInHere;

  return (
    <div className="admin-login">
      <div className="admin-login-card">
        <span className="admin-login-logo" role="img" aria-label="Meet at Ease"><Logo stacked /></span>
        <p className="admin-login-kicker">Admin Panel</p>
        <h1 className="serif">Sign in</h1>
        {!configured && <Alert kind="err">Sign-in is not configured on this site yet.</Alert>}
        {customer ? (
          <>
            <Alert kind="err">You are signed in as {user!.email}, which is a customer account. Sign out to use an admin account.</Alert>
            <button type="button" className="btn btn-primary btn-block" onClick={() => void signOut()}>Sign out</button>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            {message && <Alert kind="err">{message}</Alert>}
            <Field label="Email" type="email" autoComplete="username" error={errors.email?.message} {...register('email')} />
            <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
            <Link to="/forgot-password" className="auth-forgot">Forgot your password?</Link>
            <SubmitButton busy={isSubmitting || (signedInHere && loading)}>Sign in</SubmitButton>
          </form>
        )}
        <p className="admin-login-note">For Meet at Ease admins only.</p>
      </div>
      <Link to="/" className="admin-login-back">← Back to the shop</Link>
    </div>
  );
}
