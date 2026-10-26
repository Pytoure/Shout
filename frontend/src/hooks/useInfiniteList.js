import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Pagination par curseur générique.
 * @param {(cursor: string|null) => Promise<{items: any[], nextCursor: string|null}>} fetchPage
 * @param {any[]} deps - recharge la liste quand elles changent
 */
export default function useInfiniteList(fetchPage, deps = []) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  const load = useCallback(async (reset) => {
    const id = ++requestId.current;
    reset ? setLoading(true) : setLoadingMore(true);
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
    } catch (err) {
      if (id === requestId.current) setError(err);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;

  useEffect(() => {
    setItems([]);
    setCursor(null);
    setHasMore(true);
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const loadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) load(false);
  }, [loading, loadingMore, hasMore, load]);

  const refresh = useCallback(() => load(true), [load]);

  return { items, setItems, loading, loadingMore, hasMore, error, loadMore, refresh };
}
