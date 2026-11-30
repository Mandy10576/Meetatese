import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase, redirectUrl } from '../../lib/supabase/client';
import { forgotSchema, type ForgotValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, AuthLayout, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

export default function ForgotPassword({ notice }: { notice: string | null }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
  });
  const [error, setError] = useState<string | null>(
    notice === 'same-browser' ? 'Open the reset link in the same browser you requested it from, or request a new one.' : null,
  );
  const [sent, setSent] = useState(false);

  const submit = handleSubmit(async ({ email }) => {
    if (!supabase) return;
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl('?flow=recovery') });
    if (error) setError(authMessage(error));
    else setSent(true);
  });

  return (
    <AuthLayout title="Reset password" intro="We will email you a link to choose a new one." footer={<p><Link to="/login">Back to sign in</Link></p>}>
      {sent ? (
        // Same message whether or not the account exists.
        <Alert kind="ok">If an account exists for that email, a reset link is on its way. Open it in this browser.</Alert>
      ) : (
        <form onSubmit={submit} noValidate>
          {error && <Alert kind="err">{error}</Alert>}
          <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <SubmitButton busy={isSubmitting}>Send reset link</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
