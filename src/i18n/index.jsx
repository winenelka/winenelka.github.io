import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import ar from './ar.js';
import fr from './fr.js';

const DICTS = { ar, fr };
export const LOCALES = [
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
];

const STORAGE_KEY = 'wn.locale';
const I18nContext = createContext(null);

function detectLocale() {
  // Shareable language links: ?lang=fr / ?lang=ar win over stored choice.
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param && DICTS[param]) return param;
  } catch { /* ignore */ }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && DICTS[stored]) return stored;
  } catch { /* private mode */ }
  // A browser set to French gets French; everything else gets Arabic, which
  // is the majority language of the audience.
  const nav = (navigator.language || 'ar').toLowerCase();
  return nav.startsWith('fr') ? 'fr' : 'ar';
}

export function I18nProvider({ children }) {
  const [locale, setLocaleState] = useState(detectLocale);

  const setLocale = useCallback((next) => {
    if (!DICTS[next]) return;
    setLocaleState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  }, []);

  const dir = locale === 'fr' ? 'ltr' : 'rtl';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const t = useCallback((key, vars) => {
    const dict = DICTS[locale] ?? ar;
    let text = dict[key] ?? ar[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  }, [locale]);

  /** Picks the right column from a row that carries _ar and _fr variants. */
  const pick = useCallback((row, base) => {
    if (!row) return '';
    const primary = row[`${base}_${locale}`];
    const fallback = row[`${base}_ar`] ?? row[`${base}_fr`];
    return primary || fallback || '';
  }, [locale]);

  const value = useMemo(
    () => ({ locale, setLocale, dir, isRtl: dir === 'rtl', t, pick }),
    [locale, setLocale, dir, t, pick],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
