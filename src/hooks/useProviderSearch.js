import { useCallback, useEffect, useRef, useState } from 'react';
import { searchProviders } from '../lib/api.js';
import { isConfigured } from '../lib/supabase.js';

const PAGE_SIZE = 24;

/**
 * Paginated provider search. The old version filtered a hard-coded array in
 * the browser, which breaks the moment there is real data; this asks the
 * database and pages through results.
 */
export function useProviderSearch(filters) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(isConfigured);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const requestId = useRef(0);

  const key = JSON.stringify(filters);

  const run = useCallback(async (pageIndex, append) => {
    if (!isConfigured) { setLoading(false); return; }
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const pageSize = filters.limit ?? PAGE_SIZE;
      const rows = await searchProviders({ ...filters, limit: pageSize, offset: pageIndex * pageSize });
      if (id !== requestId.current) return; // a newer search already started
      const list = rows ?? [];
      setTotal(list.length ? Number(list[0].total_count) : 0);
      setItems((prev) => (append ? [...prev, ...list] : list));
    } catch (e) {
      if (id === requestId.current) setError(e);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPage(0);
    run(0, false);
  }, [key, run]);

  const loadMore = useCallback(() => {
    const next = page + 1;
    setPage(next);
    run(next, true);
  }, [page, run]);

  return {
    items, total, loading, error,
    hasMore: items.length < total,
    loadMore,
    retry: () => run(page, false),
  };
}
