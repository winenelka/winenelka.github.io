import { SlidersHorizontal, X } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import { useReference } from '../context/ReferenceContext.jsx';
import { Field } from './ui/index.jsx';

export function FilterPanel({ open, onToggle, filters, setFilter, onClear, resultCount }) {
  const { t, locale } = useI18n();
  const { categories, wilayas } = useReference();

  const activeChips = [];
  if (filters.categorySlug) {
    const c = categories.find((x) => x.slug === filters.categorySlug);
    if (c) activeChips.push({ key: 'categorySlug', label: locale === 'fr' ? c.name_fr : c.name_ar });
  }
  if (filters.wilayaId) {
    const w = wilayas.find((x) => x.id === Number(filters.wilayaId));
    if (w) activeChips.push({ key: 'wilayaId', label: locale === 'fr' ? w.name_fr : w.name_ar });
  }
  if (filters.query) activeChips.push({ key: 'query', label: filters.query });
  if (filters.availableOnly) activeChips.push({ key: 'availableOnly', label: t('search.availableOnly') });
  if (filters.verifiedOnly) activeChips.push({ key: 'verifiedOnly', label: t('search.verifiedOnly') });
  if (Number(filters.minRating) > 0) activeChips.push({ key: 'minRating', label: t('search.ratingPlus', { n: filters.minRating }) });
  if (filters.sort === 'rating') activeChips.push({ key: 'sort', label: t('search.sortRating') });

  return (
    <>
      <div className="filters-bar">
        <button className={`filter-btn ${open ? 'filter-on' : ''}`} onClick={onToggle} aria-expanded={open}>
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span>{t('search.filters')}</span>
        </button>
        {typeof resultCount === 'number'
          ? <span className="result-count">{t('search.resultsCount', { n: resultCount })}</span>
          : null}
      </div>

      {open ? (
        <div className="filters-panel">
          <Field label={t('search.category')}>
            <select value={filters.categorySlug ?? ''} onChange={(e) => setFilter('categorySlug', e.target.value || null)}>
              <option value="">{t('search.allCategories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{locale === 'fr' ? c.name_fr : c.name_ar}</option>
              ))}
            </select>
          </Field>

          <Field label={t('search.wilaya')}>
            <select value={filters.wilayaId ?? ''} onChange={(e) => setFilter('wilayaId', e.target.value || null)}>
              <option value="">{t('search.allWilayas')}</option>
              {wilayas.map((w) => (
                <option key={w.id} value={w.id}>{locale === 'fr' ? w.name_fr : w.name_ar}</option>
              ))}
            </select>
          </Field>

          <Field label={t('search.minRating')}>
            <select value={filters.minRating ?? '0'} onChange={(e) => setFilter('minRating', e.target.value)}>
              <option value="0">{t('search.anyRating')}</option>
              <option value="3">{t('search.ratingPlus', { n: 3 })}</option>
              <option value="4">{t('search.ratingPlus', { n: 4 })}</option>
              <option value="4.5">{t('search.ratingPlus', { n: 4.5 })}</option>
            </select>
          </Field>

          <Field label={t('search.sort')}>
            <select value={filters.sort ?? 'recommended'} onChange={(e) => setFilter('sort', e.target.value)}>
              <option value="recommended">{t('search.sortRecommended')}</option>
              <option value="rating">{t('search.sortRating')}</option>
              <option value="reviews">{t('search.sortReviews')}</option>
            </select>
          </Field>

          <div className="filter-checks">
            <label className="check-row">
              <input type="checkbox" checked={Boolean(filters.availableOnly)}
                onChange={(e) => setFilter('availableOnly', e.target.checked)} />
              {t('search.availableOnly')}
            </label>
            <label className="check-row">
              <input type="checkbox" checked={Boolean(filters.verifiedOnly)}
                onChange={(e) => setFilter('verifiedOnly', e.target.checked)} />
              {t('search.verifiedOnly')}
            </label>
          </div>

          <button className="clear-btn" onClick={onClear}>{t('action.clearFilters')}</button>
        </div>
      ) : null}

      {activeChips.length ? (
        <div className="active-filters">
          {activeChips.map((chip) => (
            <button key={chip.key} onClick={() => setFilter(chip.key, chip.key === 'query' ? '' : null)}>
              {chip.label}
              <X size={13} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
