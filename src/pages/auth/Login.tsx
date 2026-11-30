import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase, redirectUrl } from '../../lib/supabase/client';
import { loginSchema, type LoginValues } from '../../validations/auth';
import { authMessage } from '../../features/auth/errors';
import { Alert, AuthLayout, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';

const NOTICES: Record<string, { kind: 'ok' | 'err'; text: string }> = {
  confirmed: { kind: 'ok', text: 'Your email is confirmed. Please sign in.' },
  'link-error': { kind: 'err', text: 'That email link is invalid or has expired. Please request a new one.' },
};

export default function Login({ notice }: { notice: string | null }) {
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(notice ? NOTICES[notice] ?? null : null);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const submit = handleSubmit(async (values) => {
    if (!supabase) return;
    setMessage(null);
    setUnconfirmed(false);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setUnconfirmed(error.code === 'email_not_confirmed');
      setMessage({ kind: 'err', text: authMessage(error) });
    }
    // On success the route guard redirects.
  });

  const resend = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.resend({
      type: 'signup', email: getValues('email').trim(), options: { emailRedirectTo: redirectUrl() },
    });
    setMessage(error ? { kind: 'err', text: authMessage(error) } : { kind: 'ok', text: 'A new confirmation email is on its way.' });
    setUnconfirmed(false);
  };

  return (
    <AuthLayout title="Sign in" intro="Welcome back." footer={<p>New here? <Link to="/signup">Create an account</Link></p>}>
      <form onSubmit={submit} noValidate>
        {message && <Alert kind={message.kind}>{message.text}</Alert>}
        {unconfirmed && <button type="button" className="link-btn" onClick={() => void resend()}>Resend confirmation email</button>}
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Link to="/forgot-password" className="auth-forgot">Forgot your password?</Link>
        <SubmitButton busy={isSubmitting}>Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
