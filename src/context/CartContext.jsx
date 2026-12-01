import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FREE_SHIPPING_THRESHOLD } from '../data/products.js';
import { useCatalog } from '../features/catalog/CatalogContext.tsx';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const DISCOUNTS = { LINEN10: 0.1, WELCOME10: 0.1, EASE15: 0.15 };
const STORAGE_KEY = 'mae-cart-v1';

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { products } = useCatalog();
  const [items, setItems] = useState(load); // { productId, color, size, qty }
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const maxFor = useCallback(
    (productId, color, size) => Math.min(20, products.find((x) => x.id === productId)?.stock[color]?.[size] ?? 0),
    [products],
  );

  const addItem = useCallback((productId, color, size, qty = 1, { openDrawer = true } = {}) => {
    setItems((prev) => {
      const max = maxFor(productId, color, size);
      const i = prev.findIndex((x) => x.productId === productId && x.color === color && x.size === size);
      if (i >= 0) {
        const next = [...prev];
        next[i] = { ...next[i], qty: Math.min(max, next[i].qty + qty) };
        return next;
      }
      return [...prev, { productId, color, size, qty: Math.min(max, qty) }];
    });
    if (openDrawer) setOpen(true);
  }, [maxFor]);

  const setQty = useCallback((key, qty) => {
    setItems((prev) =>
      prev
        .map((x) => {
          if (`${x.productId}-${x.color}-${x.size}` !== key) return x;
          return { ...x, qty: Math.max(0, Math.min(maxFor(x.productId, x.color, x.size), qty)) };
        })
        .filter((x) => x.qty > 0)
    );
  }, [maxFor]);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((x) => `${x.productId}-${x.color}-${x.size}` !== key));
  }, []);

  const applyCode = useCallback((value) => {
    const c = value.trim().toUpperCase();
    if (!c) return { ok: false, msg: 'Enter a discount code.' };
    if (!DISCOUNTS[c]) return { ok: false, msg: 'That code is not valid.' };
    setCode(c);
    return { ok: true, msg: `${c} applied — ${DISCOUNTS[c] * 100}% off.` };
  }, []);

  const value = useMemo(() => {
    const lines = items
      .map((x) => {
        const product = products.find((p) => p.id === x.productId);
        const variant = product?.variants[x.color]?.[x.size];
        // Hidden when the product or variant is no longer on sale. Prices always come from the catalogue.
        return variant ? { ...x, key: `${x.productId}-${x.color}-${x.size}`, product, variant, lineTotal: variant.price * x.qty } : null;
      })
      .filter(Boolean);
    const count = lines.reduce((n, l) => n + l.qty, 0);
    const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
    const discount = code ? Math.round(subtotal * DISCOUNTS[code]) : 0;
    const total = subtotal - discount;
    const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - total);
    return {
      lines, count, subtotal, discount, total, code, remaining,
      progress: Math.min(1, total / FREE_SHIPPING_THRESHOLD),
      open, setOpen, addItem, setQty, removeItem, applyCode, clearCode: () => setCode(null),
      toast, showToast,
    };
  }, [products, items, code, open, toast, addItem, setQty, removeItem, applyCode, showToast]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
