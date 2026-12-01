import { useState } from 'react';
import { supabase, redirectUrl } from '../../lib/supabase/client';
import { authMessage } from './errors';
import { Alert } from './ui';

/** Emails a password-update link to the signed-in user's own address. */
export function SendResetLink({ email, label, className }: { email: string; label: string; className: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!supabase) return;
    setState('sending');
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl('?flow=recovery') });
    if (error) {
      setError(authMessage(error));
      setState('idle');
    } else {
      setState('sent');
    }
  };

  if (state === 'sent') {
    return (
      <Alert kind="ok">
        We sent a password update link to <strong>{email}</strong>. Open it in this browser to choose a new password.
      </Alert>
    );
  }
  return (
    <>
      {error && <Alert kind="err">{error}</Alert>}
      <button type="button" className={className} disabled={state === 'sending'} onClick={() => void send()}>
        {state === 'sending' ? 'Sending…' : label}
      </button>
    </>
  );
}
