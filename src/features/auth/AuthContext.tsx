import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { authRedirect, supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';
import { canResetPassword, clearPasswordReset } from './recovery';
import { navigate } from '../../router.jsx';

export type Role = Database['public']['Enums']['app_role'];
export type Profile = Database['public']['Tables']['profiles']['Row'];

interface Account {
  userId: string;
  profile: Profile | null;
  roles: Role[];
  error: string | null;
}

interface AuthValue {
  configured: boolean;
  loading: boolean;
  user: User | null;
  profile: Profile | null;
  roles: Role[];
  accountError: string | null;
  /** For showing or hiding screens only. The database enforces the real permissions. */
  isStaff: boolean;
  isAdmin: boolean;
  refreshAccount: () => Promise<void>;
  signOut: () => Promise<string | null>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

const RETRY_DELAYS_MS = [700, 1500];

/** A freshly issued sign-in token can be rejected for a moment, so retry before giving up. */
async function fetchAccount(userId: string, attempt = 0): Promise<Account> {
  if (!supabase) return { userId, profile: null, roles: [], error: null };
  const [profile, roles] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    // Staff can read every role row, so always filter to this user.
    supabase.from('user_roles').select('role').eq('user_id', userId),
  ]);
  const failed = profile.error ?? roles.error;
  if (failed) {
    console.warn('Account load failed:', failed.code, failed.message);
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay !== undefined) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return fetchAccount(userId, attempt + 1);
    }
  }
  return {
    userId,
    profile: profile.data,
    roles: (roles.data ?? []).map((r) => r.role),
    error: failed ? 'We could not load your account details. Please try again.' : null,
  };
}

/** Send the user to the right screen after arriving from an email link. */
function handleEmailLink(session: Session | null) {
  const { isRecovery, hasCode, error } = authRedirect;
  if (!isRecovery && !hasCode && !error) return;

  let target: string | null = null;
  if (error) target = `/login?notice=link-error`;
  else if (isRecovery) {
    target = session && canResetPassword(session.user.id) ? '/reset-password' : '/forgot-password?notice=same-browser';
  } else if (hasCode) target = session ? '/' : '/login?notice=confirmed';

  // Drops the one-time code from the address bar either way.
  navigate(target ?? window.location.pathname, { replace: true });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [account, setAccount] = useState<Account | null>(null);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    // getSession waits for any email-link code to be exchanged first.
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
      handleEmailLink(data.session);
    });
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') navigate('/reset-password', { replace: true });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setAccount(null);
      return;
    }
    let active = true;
    fetchAccount(userId).then((a) => active && setAccount(a));
    return () => {
      active = false;
    };
  }, [userId]);

  const refreshAccount = useCallback(async () => {
    if (userId) setAccount(await fetchAccount(userId));
  }, [userId]);

  const signOut = useCallback(async () => {
    if (!supabase) return null;
    clearPasswordReset();
    // 'local' signs out this browser only; other devices stay signed in.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    return error ? 'Sign out failed. Please try again.' : null;
  }, []);

  const value = useMemo<AuthValue>(() => {
    const current = account && account.userId === userId ? account : null;
    const active = current?.profile?.is_active ?? false;
    const roles = current?.roles ?? [];
    return {
      configured: Boolean(supabase),
      // Stay "loading" until the signed-in user's roles are known.
      loading: !ready || (userId !== null && !current),
      user: session?.user ?? null,
      profile: current?.profile ?? null,
      roles,
      accountError: current?.error ?? null,
      isStaff: active && roles.some((r) => r === 'staff' || r === 'admin'),
      isAdmin: active && roles.includes('admin'),
      refreshAccount,
      signOut,
    };
  }, [account, ready, session, userId, refreshAccount, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
