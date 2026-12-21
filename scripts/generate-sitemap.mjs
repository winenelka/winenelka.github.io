/**
 * Writes dist/sitemap.xml at build time.
 *
 * Organic search is the cheapest acquisition channel this product has:
 * people type "plombier Tunis" and "سباك صفاقس" into Google, not into an
 * app store. Category x wilaya pages are therefore the pages worth
 * indexing.
 *
 * Only URLs that return HTTP 200 with a self-canonical belong here:
 *  - /search?c=..&w=.. query URLs duplicate /services/<cat>/<wilaya>/
 *    and canonicalise (client-side) to plain /search, so they are excluded.
 *  - /pro/<slug> provider pages are SPA-only: GitHub Pages serves them
 *    via 404.html with a 404 status, so they stay out until prerendered.
 *  - App routes below get static stubs from prerender-seo.mjs (200 +
 *    own title/canonical), hence the trailing-slash form.
 */
import { writeFile, mkdir } from 'node:fs/promises';

const SITE = (process.env.VITE_SITE_URL || process.env.PUBLIC_SITE_URL || 'https://winenelka.github.io').replace(/\/$/, '');

const STATIC_PATHS = [
  ['/', '1.0', 'daily'],
  ['/search/', '0.9', 'daily'],
  ['/requests/', '0.7', 'daily'],
  ['/pricing/', '0.8', 'weekly'],
  ['/guide/', '0.6', 'monthly'],
  ['/legal/terms/', '0.3', 'yearly'],
  ['/legal/privacy/', '0.3', 'yearly'],
];

function entry(path, priority = '0.6', changefreq = 'weekly') {
  return `  <url>\n    <loc>${SITE}${path.replace(/&/g, '&amp;')}</loc>\n`
    + `    <changefreq>${changefreq}</changefreq>\n`
    + `    <priority>${priority}</priority>\n  </url>`;
}

const parts = STATIC_PATHS.map(([p, pr, cf]) => entry(p, pr, cf));
parts.push(entry('/services/', '0.9', 'weekly'));
try {
  const { FALLBACK_CATEGORIES, FALLBACK_WILAYAS } = await import('../src/lib/referenceData.js');
  for (const c of FALLBACK_CATEGORIES) {
    parts.push(entry(`/services/${c.slug}/`, '0.85', 'weekly'));
    for (const w of FALLBACK_WILAYAS) parts.push(entry(`/services/${c.slug}/${w.id}/`, '0.75', 'weekly'));
  }
} catch (e) { console.warn('sitemap: fallback categories unavailable', e.message); }


const xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
  + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${parts.join('\n')}\n</urlset>\n`;

await mkdir('dist', { recursive: true });
await writeFile('dist/sitemap.xml', xml, 'utf8');
console.log(`sitemap: wrote dist/sitemap.xml with ${parts.length} urls`);
