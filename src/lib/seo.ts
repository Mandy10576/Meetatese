import { useEffect } from 'react';

export const BRAND = 'MEET AT EASE';

/** Address search engines should treat as the real one. Set VITE_SITE_URL once the domain is live. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin).replace(/\/+$/, '');

export const absoluteUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`);

export interface Seo {
  /** Full text of the <title> tag. */
  title: string;
  description?: string;
  /** Path of the canonical page, without query string, such as /products/x. */
  path?: string;
  image?: string;
  type?: 'website' | 'product';
  /** Structured data, written into one <script type="application/ld+json">. */
  jsonLd?: object | object[];
  noindex?: boolean;
}

// What index.html shipped with, restored when a page that set its own tags closes.
const defaults = {
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
};

function setMeta(attr: 'name' | 'property', key: string, value: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (value === null) return el?.remove();
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) return el?.remove();
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

function setJsonLd(data: Seo['jsonLd'] | null) {
  let el = document.getElementById('ld-json');
  if (!data) return el?.remove();
  if (!el) {
    el = document.createElement('script');
    el.id = 'ld-json';
    el.setAttribute('type', 'application/ld+json');
    document.head.appendChild(el);
  }
  // "<" escaped so text in a description can never close the script tag.
  el.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
}

export function applySeo(seo: Seo | null) {
  const title = seo?.title ?? defaults.title;
  const description = seo?.description ?? defaults.description;
  const url = absoluteUrl(seo?.path ?? window.location.pathname);
  document.title = title;
  setMeta('name', 'description', description);
  setMeta('name', 'robots', seo?.noindex ? 'noindex, nofollow' : null);
  setCanonical(seo?.noindex ? null : url);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:type', seo?.type === 'product' ? 'product' : 'website');
  setMeta('property', 'og:image', seo?.image ? absoluteUrl(seo.image) : null);
  setMeta('name', 'twitter:card', seo?.image ? 'summary_large_image' : 'summary');
  setJsonLd(seo?.jsonLd ?? null);
}

/**
 * Sets the page's title, description, canonical link, social tags and structured data.
 * `undefined` leaves the tags alone, for a parent whose child page sets its own.
 */
export function useSeo(seo: Seo | null | undefined) {
  const key = JSON.stringify(seo ?? null) + String(seo === undefined);
  useEffect(() => {
    if (seo === undefined) return;
    applySeo(seo);
    return () => applySeo(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
