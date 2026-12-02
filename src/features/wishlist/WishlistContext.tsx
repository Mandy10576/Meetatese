import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthContext';
import { useCatalog } from '../catalog/CatalogContext';

type Id = string | number;

interface WishlistValue {
  ids: Id[];
  has: (id: Id) => boolean;
  toggle: (id: Id) => void;
  /** Guests keep a wishlist in this browser; signed-in shoppers keep it in their account. */
  saved: boolean;
}

const WishlistContext = createContext<WishlistValue | null>(null);
export const useWishlist = (): WishlistValue => {
  const value = useContext(WishlistContext);
  if (!value) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return value;
};

const STORAGE_KEY = 'mae-wishlist-v1';

function loadLocal(): Id[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function listId(userId: string): Promise<string> {
  const db = supabase!;
  const found = await db.from('wishlists').select('id').eq('user_id', userId).maybeSingle();
  if (found.error) throw found.error;
  if (found.data) return found.data.id;
  const made = await db.from('wishlists').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (made.error) throw made.error;
  const again = await db.from('wishlists').select('id').eq('user_id', userId).single();
  if (again.error) throw again.error;
  return again.data.id;
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { products, isSample, loading: catalogLoading } = useCatalog();
  const { user, loading: authLoading } = useAuth();
  const serverMode = Boolean(supabase && user && !isSample);
  const [ids, setIds] = useState<Id[]>(loadLocal);
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const wishlistId = useRef<string | null>(null);
  const wasServer = useRef(false);

  useEffect(() => {
    if (serverMode) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* storage blocked */ }
  }, [ids, serverMode]);

  // Signing in: add what the guest saved, then use the account's list.
  useEffect(() => {
    if (authLoading || catalogLoading) return;
    if (!serverMode || !user) {
      wishlistId.current = null;
      // Signed out: the account's list must not stay on this device.
      if (wasServer.current) {
        wasServer.current = false;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
        setIds([]);
      }
      return;
    }
    let active = true;
    (async () => {
      try {
        const id = await listId(user.id);
        const db = supabase!;
        const guest = loadLocal().filter((g): g is string => typeof g === 'string' && products.some((p) => p.id === g));
        if (guest.length) {
          const added = await db.from('wishlist_items').upsert(guest.map((product_id) => ({ wishlist_id: id, product_id })), { onConflict: 'wishlist_id,product_id', ignoreDuplicates: true });
          if (added.error) throw added.error;
          try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
        }
        const rows = await db.from('wishlist_items').select('product_id').eq('wishlist_id', id);
        if (rows.error) throw rows.error;
        if (!active) return;
        wishlistId.current = id;
        wasServer.current = true;
        setIds(rows.data.map((r) => r.product_id));
      } catch {
        // The wishlist is a convenience: keep whatever is on screen.
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverMode, user?.id, authLoading, catalogLoading]);

  const toggle = useCallback((id: Id) => {
    const wanted = !idsRef.current.includes(id);
    setIds((prev) => (wanted ? [...prev, id] : prev.filter((x) => x !== id)));
    if (!serverMode || !wishlistId.current || typeof id !== 'string') return;
    const db = supabase!;
    const request = wanted
      ? db.from('wishlist_items').upsert({ wishlist_id: wishlistId.current, product_id: id }, { onConflict: 'wishlist_id,product_id', ignoreDuplicates: true })
      : db.from('wishlist_items').delete().eq('wishlist_id', wishlistId.current).eq('product_id', id);
    void Promise.resolve(request).then(({ error }) => {
      if (error) setIds((prev) => (wanted ? prev.filter((x) => x !== id) : [...prev, id])); // undo
    });
  }, [serverMode]);

  const value = useMemo<WishlistValue>(() => ({ ids, has: (id) => ids.includes(id), toggle, saved: serverMode }), [ids, toggle, serverMode]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
