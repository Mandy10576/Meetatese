import { useEffect } from 'react';

let locks = 0;
export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return;
    locks++;
    document.body.style.overflow = 'hidden';
    return () => {
      locks--;
      if (locks <= 0) { locks = 0; document.body.style.overflow = ''; }
    };
  }, [active]);
}

export function useEscape(active, fn) {
  useEffect(() => {
    if (!active) return;
    const h = (e) => e.key === 'Escape' && fn();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active, fn]);
}
