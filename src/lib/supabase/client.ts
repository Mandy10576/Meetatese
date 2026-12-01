import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database';
import { grantPasswordReset } from '../../features/auth/recovery';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// What the address bar held when the app loaded. Read before Supabase cleans it up.
const search = new URLSearchParams(window.location.search);
const hash = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''));
export const authRedirect = {
  isRecovery: search.get('flow') === 'recovery',
  hasCode: search.has('code'),
  error: search.get('error_description') ?? hash.get('error_description'),
};

// null when the environment variables are missing, so the shop still loads.
export const supabase: SupabaseClient<Database> | null =
  url && key
    ? createClient<Database>(url, key, {
        auth: {
          flowType: 'pkce', // email links carry a one-time code, not tokens
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

// Subscribed here, as the client is created, so the event from an email link is never missed.
supabase?.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY' && session) grantPasswordReset(session.user.id);
});

/** Full URL Supabase should send the user back to after an email link. */
export const redirectUrl = (query = '') => `${window.location.origin}/${query}`;
