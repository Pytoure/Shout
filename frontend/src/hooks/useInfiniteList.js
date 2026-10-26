import { useCallback, useEffect, useRef, useState } from "react";
import { readCache, writeCache } from "../lib/cache";

/**
 * Pagination par curseur générique, avec cache local optionnel de la première page
 * (affichage instantané, même hors ligne, puis rafraîchissement en arrière-plan).
 * @param {(cursor: string|null) => Promise<{items: any[], nextCursor: string|null}>} fetchPage
 * @param {any[]} deps - recharge la liste quand elles changent
 * @param {{ cacheKey?: string }} [options]
 */
export default function useInfiniteList(fetchPage, deps = [], { cacheKey } = {}) {
  const initial = cacheKey ? readCache(cacheKey)?.data : null;
  const [items, setItems] = useState(() => initial?.items || []);
  const [cursor, setCursor] = useState(() => initial?.nextCursor ?? null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(!initial);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;
  const cacheKeyRef = useRef(cacheKey);
  cacheKeyRef.current = cacheKey;

  const load = useCallback(async (reset, { silent = false } = {}) => {
    const id = ++requestId.current;
    if (reset) silent ? setRefreshing(true) : setLoading(true);
    else setLoadingMore(true);
    setError(null);
    try {
      const page = await fetchRef.current(reset ? null : cursorRef.current);
      if (id !== requestId.current) return;
      setItems((prev) => {
        if (reset) return page.items;
        const seen = new Set(prev.map((i) => i._id));
        return [...prev, ...page.items.filter((i) => !seen.has(i._id))];
      });
      setCursor(page.nextCursor);
      setHasMore(Boolean(page.nextCursor));
      if (reset && cacheKeyRef.current) writeCache(cacheKeyRef.current, { items: page.items.slice(0, 30), nextCursor: page.nextCursor });
    } catch (err) {
      // Hors ligne avec des données en cache : on garde l'affichage sans erreur bloquante.
      if (id === requestId.current && !(silent && err.offline)) setError(err);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const cached = cacheKey ? readCache(cacheKey)?.data : null;
    setItems(cached?.items || []);
    setCursor(cached?.nextCursor ?? null);
    setHasMore(true);
    load(true, { silent: Boolean(cached) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) load(false);
  }, [loading, loadingMore, hasMore, load]);

  const refresh = useCallback(() => load(true, { silent: items.length > 0 }), [load, items.length]);

  return { items, setItems, loading, loadingMore, refreshing, hasMore, error, loadMore, refresh };
}
