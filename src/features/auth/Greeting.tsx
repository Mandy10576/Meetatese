import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { Icon } from '../../components/Icons.jsx';

const KEY = 'mae-greeted';
const SHOW_FOR_MS = 4500;

// Remember who has been greeted, so a page refresh does not greet them again.
const greeted = {
  get(): string | null {
    try { return sessionStorage.getItem(KEY); } catch { return null; }
  },
  set(userId: string | null) {
    try {
      if (userId) sessionStorage.setItem(KEY, userId);
      else sessionStorage.removeItem(KEY);
    } catch { /* storage blocked: the greeting may repeat */ }
  },
};

/** A short welcome pop-up at the top of the screen after signing in. */
export default function Greeting() {
  const { user, profile, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      greeted.set(null);
      setOpen(false);
    } else if (greeted.get() !== userId) {
      greeted.set(userId);
      setOpen(true);
    }
  }, [userId, loading]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), SHOW_FOR_MS);
    return () => clearTimeout(timer);
  }, [open]);

  const fullName = profile?.full_name || (user?.user_metadata.full_name as string | undefined) || '';
  const firstName = fullName.trim().split(/\s+/)[0];

  return (
    <div className="greet-wrap" role="status" aria-live="polite">
      {open && user && (
        <div className="greet-pop">
          <p className="serif">Welcome{firstName ? <>, <em>{firstName}</em></> : null}</p>
          <button type="button" aria-label="Close greeting" onClick={() => setOpen(false)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
