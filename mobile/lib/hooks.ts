import { useCallback, useEffect, useRef, useState } from 'react';

type AsyncState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
};

/**
 * Charge des données asynchrones avec annulation, rafraîchissement manuel
 * et rechargement quand `deps` change.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    error: null,
    loading: true,
    refreshing: false,
  });
  const requestId = useRef(0);
  const mounted = useRef(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async (refreshing: boolean) => {
    const id = ++requestId.current;
    setState((current) => ({
      ...current,
      loading: !refreshing && !current.data ? true : current.loading,
      refreshing,
      error: null,
    }));
    try {
      const data = await loaderRef.current();
      if (id !== requestId.current || !mounted.current) return;
      setState({ data, error: null, loading: false, refreshing: false });
    } catch (error) {
      if (id !== requestId.current || !mounted.current) return;
      setState((current) => ({
        ...current,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
        loading: false,
        refreshing: false,
      }));
    }
  }, []);

  useEffect(() => {
    load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const refresh = useCallback(() => load(true), [load]);

  return { ...state, refresh };
}

/** Retarde la valeur (recherche). */
export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
