import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthContext';
import { useCatalog } from '../catalog/CatalogContext';
import { useSettings } from '../settings/useSettings';
import type { StoreProduct, Variant } from '../catalog/types';
import { fetchCartRows, getCartId, setCartQuantity } from './api';

export interface CartItem {
  productId: string | number;
  color: string;
  size: string;
  qty: number;
}

export interface CartLine extends CartItem {
  key: string;
  product: StoreProduct;
  variant: Variant;
  lineTotal: number;
}

interface CartValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  code: string | null;
  remaining: number;
  progress: number;
  /** True once a signed-in user's saved cart has loaded. */
  ready: boolean;
  /** Changes whenever the saved cart changes, so other screens can refetch. */
  version: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  addItem: (productId: string | number, color: string, size: string, qty?: number, options?: { openDrawer?: boolean }) => void;
  setQty: (key: string, qty: number) => void;
  removeItem: (key: string) => void;
  applyCode: (value: string) => Promise<{ ok: boolean; msg: string }>;
  clearCode: () => void;
  reloadCart: () => void;
  toast: string | null;
  showToast: (message: string) => void;
}

const CartContext = createContext<CartValue | null>(null);
export const useCart = (): CartValue => {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside <CartProvider>');
  return value;
};

const STORAGE_KEY = 'mae-cart-v1';
const CODE_KEY = 'mae-discount-code';
const MAX_QTY = 20;

function loadCode(): string | null {
  try { return sessionStorage.getItem(CODE_KEY); } catch { return null; }
}

function loadLocal(): CartItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const keyOf = (i: { productId: string | number; color: string; size: string }) => `${i.productId}-${i.color}-${i.size}`;

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, isSample, loading: catalogLoading } = useCatalog();
  const { user, loading: authLoading } = useAuth();
  const settings = useSettings();
  // Signed-in shoppers have a saved cart; guests keep theirs in this browser.
  const serverMode = Boolean(supabase && user && !isSample);

  const [items, setItems] = useState<CartItem[]>(loadLocal);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>(loadCode);
  const [discount, setDiscount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const cartId = useRef<string | null>(null);
  const wasServer = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const variantId = useCallback(
    (i: { productId: string | number; color: string; size: string }) =>
      products.find((p) => p.id === i.productId)?.variants[i.color]?.[i.size]?.id ?? null,
    [products],
  );
  const maxFor = useCallback(
    (i: { productId: string | number; color: string; size: string }) =>
      Math.min(MAX_QTY, products.find((p) => p.id === i.productId)?.stock[i.color]?.[i.size] ?? 0),
    [products],
  );

  // Keep an applied code through a page refresh, so checkout never drops the discount.
  useEffect(() => {
    try {
      if (code) sessionStorage.setItem(CODE_KEY, code);
      else sessionStorage.removeItem(CODE_KEY);
    } catch { /* storage blocked */ }
  }, [code]);

  // Guests: keep the cart in this browser.
  useEffect(() => {
    if (serverMode) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* storage blocked */ }
  }, [items, serverMode]);

  // Signing in: merge the guest cart into the saved cart, then use the saved cart.
  useEffect(() => {
    if (authLoading || catalogLoading) return;
    if (!serverMode || !user) {
      cartId.current = null;
      // Signed out: the account's cart must not stay on this device.
      if (wasServer.current) {
        wasServer.current = false;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
        setItems([]); setCode(null); setDiscount(0);
      }
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    (async () => {
      try {
        const id = await getCartId(user.id);
        let rows = await fetchCartRows(id);
        const guestItems = loadLocal();
        if (guestItems.length) {
          const saved = new Map(rows.map((r) => [r.variant_id, r.quantity]));
          for (const item of guestItems) {
            const vid = variantId(item);
            if (!vid) continue;
            const qty = Math.min(maxFor(item), (saved.get(vid) ?? 0) + item.qty);
            if (qty > 0) await setCartQuantity(id, vid, qty);
          }
          try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
          rows = await fetchCartRows(id);
        }
        if (!active) return;
        const index = new Map<string, CartItem>();
        for (const p of products) for (const [color, sizes] of Object.entries(p.variants)) for (const [size, v] of Object.entries(sizes)) {
          index.set(v.id, { productId: p.id, color, size, qty: 0 });
        }
        cartId.current = id;
        wasServer.current = true;
        setItems(rows.flatMap((r) => { const base = index.get(r.variant_id); return base ? [{ ...base, qty: r.quantity }] : []; }));
        setVersion((v) => v + 1);
      } catch {
        if (active) showToast('We could not load your saved cart. Please refresh.');
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => { active = false; };
    // The catalogue and user decide what to load; later cart edits are written one by one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverMode, user?.id, authLoading, catalogLoading, reload]);

  const save = useCallback(async (item: CartItem, qty: number) => {
    if (!serverMode || !cartId.current) return;
    const vid = variantId(item);
    if (!vid) return;
    try {
      await setCartQuantity(cartId.current, vid, qty);
      setVersion((v) => v + 1);
    } catch {
      showToast('We could not save your cart. Please try again.');
      setReload((n) => n + 1);
    }
  }, [serverMode, variantId, showToast]);

  const addItem = useCallback<CartValue['addItem']>((productId, color, size, qty = 1, { openDrawer = true } = {}) => {
    const item = { productId, color, size };
    const current = itemsRef.current.find((i) => keyOf(i) === keyOf(item));
    const next = Math.min(maxFor(item), (current?.qty ?? 0) + qty);
    if (next <= 0) return;
    setItems((prev) => current ? prev.map((i) => (keyOf(i) === keyOf(item) ? { ...i, qty: next } : i)) : [...prev, { ...item, qty: next }]);
    void save({ ...item, qty: next }, next);
    if (openDrawer) setOpen(true);
  }, [maxFor, save]);

  const setQty = useCallback((key: string, qty: number) => {
    const current = itemsRef.current.find((i) => keyOf(i) === key);
    if (!current) return;
    const next = Math.max(0, Math.min(maxFor(current), qty));
    setItems((prev) => prev.flatMap((i) => (keyOf(i) !== key ? [i] : next > 0 ? [{ ...i, qty: next }] : [])));
    void save(current, next);
  }, [maxFor, save]);

  const removeItem = useCallback((key: string) => setQty(key, 0), [setQty]);

  const lines = useMemo<CartLine[]>(() => items.flatMap((x) => {
    const product = products.find((p) => p.id === x.productId);
    const variant = product?.variants[x.color]?.[x.size];
    // Hidden when the product is no longer on sale. Prices always come from the catalogue.
    return product && variant ? [{ ...x, key: keyOf(x), product, variant, lineTotal: variant.price * x.qty }] : [];
  }), [items, products]);

  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  // Discounts are worked out by the database, never in the browser.
  const quoteCoupon = useCallback(async (value: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc('checkout_quote', { p_coupon: value });
    if (error || !data) return null;
    return data as { discount: number; coupon_error: string | null };
  }, []);

  useEffect(() => {
    if (!code) { setDiscount(0); return; }
    if (!serverMode || !ready) return;
    if (lines.length === 0) { setDiscount(0); return; }
    let active = true;
    const timer = setTimeout(async () => {
      const quote = await quoteCoupon(code);
      if (!active || !quote) return;
      if (quote.coupon_error) { setCode(null); setDiscount(0); showToast(quote.coupon_error); } else setDiscount(Number(quote.discount));
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [code, serverMode, ready, version, lines.length, quoteCoupon, showToast]);

  const applyCode = useCallback<CartValue['applyCode']>(async (value) => {
    const entered = value.trim().toUpperCase();
    if (!entered) return { ok: false, msg: 'Enter a discount code.' };
    if (!serverMode) return { ok: false, msg: 'Sign in to use a discount code.' };
    if (lines.length === 0) return { ok: false, msg: 'Add something to your cart first.' };
    const quote = await quoteCoupon(entered);
    if (!quote) return { ok: false, msg: 'We could not check that code. Please try again.' };
    if (quote.coupon_error) return { ok: false, msg: quote.coupon_error };
    setCode(entered);
    setDiscount(Number(quote.discount));
    return { ok: true, msg: `${entered} applied.` };
  }, [serverMode, lines.length, quoteCoupon]);

  const total = Math.max(0, subtotal - discount);
  const remaining = Math.max(0, settings.freeShippingThreshold - total);

  const value = useMemo<CartValue>(() => ({
    lines, count, subtotal, discount, total, code, remaining,
    progress: Math.min(1, total / (settings.freeShippingThreshold || 1)),
    ready, version, open, setOpen, addItem, setQty, removeItem, applyCode,
    clearCode: () => { setCode(null); setDiscount(0); },
    reloadCart: () => setReload((n) => n + 1),
    toast, showToast,
  }), [lines, count, subtotal, discount, total, code, remaining, settings.freeShippingThreshold, ready, version, open, addItem, setQty, removeItem, applyCode, toast, showToast]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
