import { useEffect } from 'react';

const DEFAULT_TITLE = 'وين نلقى؟ | Win Nalqa';

// Canonical origin: build-time VITE_SITE_URL wins, otherwise the origin the
// visitor is actually on (so previews never canonicalise to production).
export const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
export function siteOrigin() {
  return SITE_URL || window.location.origin;
}

function setMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel, href) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Per-page title, description, canonical and JSON-LD.
 *
 * A client-rendered SPA is close to invisible to search engines, and organic
 * search ("plombier Tunis", "سباك صفاقس") is the cheapest way this product
 * gets clients. Netlify's prerendering, or a later move to SSR, turns these
 * tags into indexable pages; without them there is nothing to index.
 */
export function useSeo({ title, description, locale = 'ar', jsonLd, noIndex = false }) {
  useEffect(() => {
    const full = title ? `${title} | ${DEFAULT_TITLE.split('|')[0].trim()}` : DEFAULT_TITLE;
    document.title = full;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:locale', locale === 'fr' ? 'fr_TN' : 'ar_TN');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'robots', noIndex ? 'noindex,nofollow' : 'index,follow');
    setLink('canonical', siteOrigin() + window.location.pathname);
    setMeta('property', 'og:url', siteOrigin() + window.location.pathname);
    setMeta('property', 'og:image', `${siteOrigin()}/icon-512.png`);
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', `${siteOrigin()}/icon-512.png`);

    let script = document.getElementById('wn-jsonld');
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script');
        script.id = 'wn-jsonld';
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (script) {
      script.textContent = '';
    }
  }, [title, description, locale, noIndex, jsonLd]);
}

export function providerJsonLd(provider, locale) {
  if (!provider) return null;
  const name = provider.display_name;
  const area = locale === 'fr' ? provider.wilaya_fr : provider.wilaya_ar;
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name,
    description: locale === 'fr' ? provider.headline_fr : provider.headline_ar,
    address: { '@type': 'PostalAddress', addressRegion: area, addressCountry: 'TN' },
    areaServed: area,
    ...(provider.rating_count > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: provider.rating_avg,
        reviewCount: provider.rating_count,
        bestRating: 5,
      },
    }),
  };
}
