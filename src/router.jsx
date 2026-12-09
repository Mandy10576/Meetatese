import { useEffect, useState } from 'react';

// Real paths (/products/olive-green-...), not #/ links, so search engines can index every page.
// The host must send unknown paths to index.html: see vercel.json.

const CHANGE = 'routechange';

/** Old links: #/shop → /shop, and /product/x → /products/x. */
function upgradeLegacyUrl() {
  const { hash, pathname, search } = window.location;
  let next = null;
  if (hash.startsWith('#/')) next = hash.slice(1);
  else if (pathname.startsWith('/product/')) next = `/products/${pathname.slice(9)}${search}`;
  if (next?.startsWith('/product/')) next = `/products/${next.slice(9)}`;
  if (next) window.history.replaceState(null, '', next);
}
upgradeLegacyUrl();

function parse() {
  const path = decodeURIComponent(window.location.pathname).replace(/\/+$/, '') || '/';
  return { path, query: new URLSearchParams(window.location.search) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => {
      setRoute(parse());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onChange);
    window.addEventListener(CHANGE, onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(CHANGE, onChange);
    };
  }, []);
  return route;
}

/** Go to an internal path. `replace` leaves no history entry, so Back does not bounce. */
export const navigate = (to, { replace = false } = {}) => {
  const current = window.location.pathname + window.location.search;
  if (to === current && !replace) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
  window.dispatchEvent(new Event(CHANGE));
};

/** @param {{ to: string, children?: any, onClick?: (e: any) => void, target?: string, [key: string]: any }} props */
export function Link({ to, children, onClick, target, ...rest }) {
  const follow = (e) => {
    onClick?.(e);
    // Let the browser handle new tabs, modified clicks and anything already handled.
    if (e.defaultPrevented || e.button !== 0 || target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={follow} target={target} {...rest}>
      {children}
    </a>
  );
}
