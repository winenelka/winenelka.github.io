/**
 * Writes dist/sitemap.xml at build time.
 *
 * Organic search is the cheapest acquisition channel this product has:
 * people type "plombier Tunis" and "سباك صفاقس" into Google, not into an
 * app store. Category x wilaya pages are therefore the pages worth
 * indexing, and provider profiles are pulled from the database when
 * credentials are available at build time.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const SITE = (process.env.VITE_SITE_URL || process.env.PUBLIC_SITE_URL || 'https://winenelka.github.io').replace(/\/$/, '');
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;

const STATIC_PATHS = [
  ['/', '1.0', 'daily'],
  ['/search', '0.9', 'daily'],
  ['/requests', '0.7', 'daily'],
  ['/pricing', '0.8', 'weekly'],
  ['/guide', '0.6', 'monthly'],
  ['/legal/terms', '0.3', 'yearly'],
  ['/legal/privacy', '0.3', 'yearly'],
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

if (url && key) {
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });

    const { data: categories, error: catErr } = await supabase
      .from('categories').select('slug').eq('is_active', true);
    if (catErr) console.warn('sitemap: categories error', catErr.code, catErr.message);
    const { data: wilayas, error: wilErr } = await supabase.from('wilayas').select('id, name_fr');
    if (wilErr) console.warn('sitemap: wilayas error', wilErr.code, wilErr.message);

    for (const c of categories ?? []) {
      parts.push(entry(`/search?c=${c.slug}`, '0.8', 'weekly'));
      for (const w of wilayas ?? []) {
        parts.push(entry(`/search?c=${c.slug}&w=${w.id}`, '0.7', 'weekly'));
      }
    }

    // Public provider pages, through the same RPC the app uses.
    // Full parameter set, exactly as src/lib/api.js sends it, so a broken
    // search RPC shows up in the deploy log instead of silently on /search.
    const { data: providers, error: rpcErr } = await supabase
      .rpc('search_providers', {
        p_query: null, p_category: null, p_wilaya: null, p_min_rating: 0,
        p_available_only: false, p_verified_only: false,
        p_limit: 60, p_offset: 0, p_ids: null,
      });
    if (rpcErr) console.warn('sitemap: search_providers error', rpcErr.code, rpcErr.message, rpcErr.details ?? '', rpcErr.hint ?? '');
    for (const p of providers ?? []) {
      if (p.slug) parts.push(entry(`/pro/${p.slug}`, '0.7', 'weekly'));
    }

    console.log(`sitemap: ${categories?.length ?? 0} categories, ${wilayas?.length ?? 0} wilayas, ${providers?.length ?? 0} providers`);
  } catch (e) {
    console.warn('sitemap: database unreachable, writing static paths only —', e.message);
  }
} else {
  // No database at build time: still emit category x wilaya search URLs
  // from the bundled catalogue slugs (24 categories x 24 wilayas).
  const { FALLBACK_CATEGORIES, FALLBACK_WILAYAS } = await import('../src/lib/referenceData.js');
  for (const c of FALLBACK_CATEGORIES) {
    parts.push(entry(`/search?c=${c.slug}`, '0.8', 'weekly'));
    for (const w of FALLBACK_WILAYAS) {
      parts.push(entry(`/search?c=${c.slug}&w=${w.id}`, '0.7', 'weekly'));
    }
  }
  console.warn('sitemap: VITE_SUPABASE_* not set, using bundled catalogue');
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
  + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${parts.join('\n')}\n</urlset>\n`;

await mkdir('dist', { recursive: true });
await writeFile('dist/sitemap.xml', xml, 'utf8');
console.log(`sitemap: wrote dist/sitemap.xml with ${parts.length} urls`);
