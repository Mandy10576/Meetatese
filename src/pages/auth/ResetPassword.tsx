import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../../lib/supabase/client';
import { resetSchema, type ResetValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, AuthLayout, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';
import { useAuth } from '../../features/auth/AuthContext';
import { canResetPassword, clearPasswordReset } from '../../features/auth/recovery';
import { SendResetLink } from '../../features/auth/SendResetLink';

/** The form is available only after opening the link emailed to the user. */
export default function ResetPassword() {
  const { user } = useAuth();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = handleSubmit(async ({ password }) => {
    if (!supabase || !user) return;
    if (!canResetPassword(user.id)) {
      setError('This link has expired. Please request a new one.');
      return;
    }
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(authMessage(error));
      return;
    }
    // A changed password should end sessions on other devices.
    await supabase.auth.signOut({ scope: 'others' });
    clearPasswordReset();
    setDone(true);
  });

  if (!done && user?.email && !canResetPassword(user.id)) {
    return (
      <AuthLayout title="Verify by email" intro="For your security, passwords can only be changed from a link we email to you." footer={<p><Link to="/account">Back to my account</Link></p>}>
        <SendResetLink email={user.email} label="Email me the link" className="btn btn-primary btn-block" />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="New password" footer={<p><Link to="/">Continue to the shop</Link></p>}>
      {done ? (
        <Alert kind="ok">Your password has been updated.</Alert>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <Alert kind="err">{error}</Alert>}
          <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." error={errors.password?.message} {...register('password')} />
          <Field label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
          <SubmitButton busy={isSubmitting}>Update password</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
