import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../../lib/supabase/client';
import { resetSchema, type ResetValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, AuthLayout, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

/** Reached from the emailed link, or from the account page while signed in. */
export default function ResetPassword() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
  });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = handleSubmit(async ({ password }) => {
    if (!supabase) return;
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(authMessage(error));
      return;
    }
    // A changed password should end sessions on other devices.
    await supabase.auth.signOut({ scope: 'others' });
    setDone(true);
  });

  return (
    <AuthLayout title="New password" footer={<p><Link to="/account">Go to my account</Link></p>}>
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
