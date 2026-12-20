import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import { useReference } from '../context/ReferenceContext.jsx';

/** Suggestions are drawn from the category keywords, which carry Arabic,
 *  French and Arabizi spellings, so typing "plomb" or "sabbak" both land. */
export function SearchBar({ value, onChange, onSubmit, autoFocus = false }) {
  const { t, locale } = useI18n();
  const { categories } = useReference();
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (q.length < 2) return [];
    const hits = [];
    for (const c of categories) {
      const label = locale === 'fr' ? c.name_fr : c.name_ar;
      const pool = [c.name_ar, c.name_fr, ...(c.keywords ?? [])];
      if (pool.some((k) => String(k).toLowerCase().includes(q))) {
        hits.push({ label, slug: c.slug, id: c.id });
      }
      if (hits.length >= 6) break;
    }
    return hits;
  }, [value, categories, locale]);

  return (
    <div className="searchbox">
      <Search size={21} aria-hidden="true" />
      <input
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter') { setOpen(false); onSubmit(value); }
        }}
        placeholder={t('home.hero.placeholder')}
        aria-label={t('action.search')}
      />
      <button onClick={() => onSubmit(value)} className="btn btn-primary btn-sm">
        {t('action.searchNow')}
        <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
      </button>

      {open && suggestions.length ? (
        <div className="suggestions-box" role="listbox">
          {suggestions.map((s) => (
            <button key={s.slug} onMouseDown={() => { onChange(s.label); onSubmit(s.label, s.id); setOpen(false); }}>
              <Search size={14} aria-hidden="true" />
              {s.label}
              <span>{t('search.suggestion')}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
