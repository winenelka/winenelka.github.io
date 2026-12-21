import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { SearchBar } from '../components/SearchBar.jsx';
import { FilterPanel } from '../components/Filters.jsx';
import { ProviderCard } from '../components/provider/ProviderCard.jsx';
import { Button, EmptyState, Notice, SkeletonGrid } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { useReference } from '../context/ReferenceContext.jsx';
import { useProviderSearch } from '../hooks/useProviderSearch.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { fetchFavorites, toggleFavorite } from '../lib/api.js';
import { useSeo } from '../lib/seo.js';

export default function SearchResults() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { openAuth, notify } = useUI();
  const { categories } = useReference();
  const [params, setParams] = useSearchParams();

  const [queryInput, setQueryInput] = useState(params.get('q') ?? '');
  const [panelOpen, setPanelOpen] = useState(false);
  const [savedIds, setSavedIds] = useState([]);
  const debouncedQuery = useDebounce(queryInput, 400);

  const categorySlug = params.get('c');
  const category = useMemo(
    () => categories.find((c) => c.slug === categorySlug) ?? null,
    [categories, categorySlug],
  );

  const filters = useMemo(() => ({
    query: debouncedQuery.trim(),
    categoryId: category?.id ?? params.get('cid') ?? null,
    wilayaId: params.get('w') ? Number(params.get('w')) : null,
    minRating: params.get('r') ?? 0,
    availableOnly: params.get('av') === '1',
    verifiedOnly: params.get('v') === '1',
    sort: params.get('s') ?? 'recommended',
  }), [debouncedQuery, category, params]);

  const { items: rawItems, total, loading, error, hasMore, loadMore, retry } = useProviderSearch(filters);
  const items = useMemo(() => {
    if (filters.sort === 'rating') return [...rawItems].sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || (b.rating_count ?? 0) - (a.rating_count ?? 0));
    if (filters.sort === 'reviews') return [...rawItems].sort((a, b) => (b.rating_count ?? 0) - (a.rating_count ?? 0));
    return rawItems;
  }, [rawItems, filters.sort]);

  const categoryName = category ? (locale === 'fr' ? category.name_fr : category.name_ar) : null;
  useSeo({
    title: categoryName
      ? `${categoryName}${filters.wilayaId ? '' : ''}`
      : filters.query || t('search.title'),
    description: t('app.meta.description'),
    locale,
  });

  useEffect(() => {
    if (!user) { setSavedIds([]); return; }
    fetchFavorites(user.id)
      .then((rows) => setSavedIds((rows ?? []).map((r) => r.provider_id)))
      .catch(() => setSavedIds([]));
  }, [user]);

  const setFilter = useCallback((key, value) => {
    const next = new URLSearchParams(params);
    const map = {
      categorySlug: 'c', wilayaId: 'w', minRating: 'r',
      availableOnly: 'av', verifiedOnly: 'v', query: 'q', sort: 's',
    };
    const param = map[key];
    if (key === 'query') { setQueryInput(value ?? ''); }
    if (value === null || value === '' || value === false || value === '0' || value === 'recommended') next.delete(param);
    else next.set(param, value === true ? '1' : String(value));
    if (key === 'categorySlug' && value) next.delete('cid');
    setParams(next, { replace: true });
  }, [params, setParams]);

  function submit(value, categoryId) {
    const next = new URLSearchParams(params);
    if (value?.trim()) next.set('q', value.trim()); else next.delete('q');
    if (categoryId) next.set('cid', categoryId);
    setParams(next, { replace: true });
  }

  async function onToggleSave(providerId, isSaved) {
    if (!user) { openAuth({ mode: 'login' }); return; }
    setSavedIds((ids) => (isSaved ? ids.filter((x) => x !== providerId) : [...ids, providerId]));
    try {
      await toggleFavorite(user.id, providerId, isSaved);
    } catch {
      setSavedIds((ids) => (isSaved ? [...ids, providerId] : ids.filter((x) => x !== providerId)));
      notify(t('error.generic'), 'error');
    }
  }

  return (
    <main className="subpage">
      <div className="section-head">
        <div>
          <span className="overline">{t('home.results.overline')}</span>
          <h1>{categoryName ?? t('search.title')}</h1>
          <p>{t('home.results.sub')}</p>
        </div>
      </div>

      <div className="search-wrap">
        <SearchBar value={queryInput} onChange={setQueryInput} onSubmit={submit} />
      </div>

      <FilterPanel
        open={panelOpen}
        onToggle={() => setPanelOpen((v) => !v)}
        filters={{ ...filters, categorySlug, query: queryInput }}
        setFilter={setFilter}
        onClear={() => { setQueryInput(''); setParams(new URLSearchParams(), { replace: true }); }}
        resultCount={loading ? undefined : total}
      />

      {error ? (
        <Notice tone="warn" title={t('error.generic')}>
          <Button variant="ghost" size="sm" onClick={retry}>{t('action.retry')}</Button>
        </Notice>
      ) : null}

      {loading && !items.length ? <SkeletonGrid count={6} /> : items.length ? (
        <>
          <div className="people-grid">
            {items.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                saved={savedIds.includes(p.id)}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>
          {hasMore ? (
            <div className="load-more">
              <Button variant="outline" loading={loading} onClick={loadMore}>
                {t('action.loadMore')}
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={Search}
          title={t('search.emptyLaunch.title')}
          body={t('search.emptyLaunch.body')}
          action={(
            <div className="empty-actions">
              <Button variant="primary" onClick={() => openAuth({ role: 'provider', mode: 'signup' })}>
                {t('launch.ctaProvider')}
              </Button>
              <Button variant="ghost" onClick={() => { setQueryInput(''); setParams(new URLSearchParams(), { replace: true }); }}>
                {t('action.showAll')}
              </Button>
              <Link className="btn btn-outline" to="/pricing">{t('launch.ctaPricing')}</Link>
            </div>
          )}
        />
      )}
    </main>
  );
}
