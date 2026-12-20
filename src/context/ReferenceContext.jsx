import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { fetchCategories, fetchWilayas } from '../lib/api.js';
import { isConfigured } from '../lib/supabase.js';
import { FALLBACK_CATEGORIES, FALLBACK_WILAYAS } from '../lib/referenceData.js';

const ReferenceContext = createContext(null);

/** Categories and wilayas change rarely, so they are loaded once per session
 *  instead of on every page that needs a dropdown. */
export function ReferenceProvider({ children }) {
  // Start from the bundled catalogue so the first paint is complete;
  // live rows replace it when Supabase answers.
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [wilayas, setWilayas] = useState(FALLBACK_WILAYAS);
  const [loading, setLoading] = useState(isConfigured);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const [cats, wils] = await Promise.all([fetchCategories(), fetchWilayas()]);
        if (cancelled) return;
        if (cats?.length) setCategories(cats);
        if (wils?.length) setWilayas(wils);
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const value = useMemo(() => ({
    categories, wilayas, loading, error,
    categoryBySlug: (slug) => categories.find((c) => c.slug === slug) ?? null,
    categoryById: (id) => categories.find((c) => c.id === id) ?? null,
    wilayaById: (id) => wilayas.find((w) => w.id === Number(id)) ?? null,
  }), [categories, wilayas, loading, error]);

  return <ReferenceContext.Provider value={value}>{children}</ReferenceContext.Provider>;
}

export function useReference() {
  const ctx = useContext(ReferenceContext);
  if (!ctx) throw new Error('useReference must be used inside ReferenceProvider');
  return ctx;
}
