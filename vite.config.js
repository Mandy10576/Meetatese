import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { launchCollection } from './src/data/launchCollection.js';

/**
 * The address search engines should index. Set VITE_SITE_URL (for example https://meetatease.in)
 * once the domain points here; until then Vercel's production address is used.
 */
function siteUrl() {
  const explicit = process.env.VITE_SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (explicit || (vercel ? `https://${vercel}` : 'https://meetatese.vercel.app')).replace(/\/+$/, '');
}

const PUBLIC_PAGES = ['/', '/shop', '/fabric', '/about', '/returns', '/contact', '/terms', '/privacy', '/refund-cancellation', '/shipping'];
const PRIVATE_PATHS = ['/admin', '/account', '/checkout', '/wishlist', '/login', '/signup', '/forgot-password', '/reset-password'];

const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * After the build: a copy of index.html per launch shirt with its own title, description and
 * canonical link already in the HTML (for crawlers and link previews that do not run JavaScript),
 * plus sitemap.xml and robots.txt. The app still updates every tag from live data once it loads.
 */
function seoFiles() {
  let outDir = 'dist';
  return {
    name: 'seo-files',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    closeBundle() {
      const site = siteUrl();
      const shell = readFileSync(join(outDir, 'index.html'), 'utf8');

      for (const p of launchCollection) {
        const url = `${site}/products/${p.slug}`;
        const head = [
          `<link rel="canonical" href="${url}" />`,
          `<meta property="og:title" content="${escape(p.seoTitle)}" />`,
          `<meta property="og:description" content="${escape(p.seoDescription)}" />`,
          `<meta property="og:url" content="${url}" />`,
          '<meta property="og:type" content="product" />',
        ].join('\n    ');
        const html = shell
          .replace(/<title>[^<]*<\/title>/, `<title>${escape(p.seoTitle)}</title>`)
          .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escape(p.seoDescription)}" />\n    ${head}`);
        const dir = join(outDir, 'products', p.slug);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), html);
      }

      const today = new Date().toISOString().slice(0, 10);
      const urls = [...PUBLIC_PAGES, ...launchCollection.map((p) => `/products/${p.slug}`)];
      writeFileSync(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site}${u === '/' ? '/' : u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
      writeFileSync(join(outDir, 'robots.txt'), `User-agent: *
${PRIVATE_PATHS.map((p) => `Disallow: ${p}`).join('\n')}
Allow: /

Sitemap: ${site}/sitemap.xml
`);
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), seoFiles()],
  // The same address for canonical links in the app as in the sitemap.
  define: command === 'build' ? { 'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl()) } : {},
}));
