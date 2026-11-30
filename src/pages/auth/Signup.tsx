import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase, redirectUrl } from '../../lib/supabase/client';
import { signupSchema, type SignupValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, AuthLayout, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

export default function Signup() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = handleSubmit(async ({ fullName, email, password }) => {
    if (!supabase) return;
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // Only the name is sent. Roles are assigned by the database.
      options: { data: { full_name: fullName }, emailRedirectTo: redirectUrl() },
    });
    if (error) setError(authMessage(error));
    else if (!data.session) setSentTo(email); // confirmation required
  });

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" footer={<p><Link to="/login">Back to sign in</Link></p>}>
        <Alert kind="ok">
          If <strong>{sentTo}</strong> is new to us, we have sent a confirmation link. Open it in this browser to finish.
          If you already have an account, sign in or reset your password.
        </Alert>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create account" intro="Save your details and follow your orders." footer={<p>Already registered? <Link to="/login">Sign in</Link></p>}>
      <form onSubmit={submit} noValidate>
        {error && <Alert kind="err">{error}</Alert>}
        <Field label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." error={errors.password?.message} {...register('password')} />
        <Field label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <SubmitButton busy={isSubmitting}>Create account</SubmitButton>
      </form>
    </AuthLayout>
  );
}
