import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { fetchNearbyVendors } from '../lib/discovery';
import type { LibraryCategory } from '../constants/categories';

export type DirectoryListing = {
  id: string;
  name: string;
  category: LibraryCategory;
  image_url: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  locality: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  slug?: string | null;
  description?: string | null;
  distance_km?: number;
};
const PAGE_SIZE = 30;
export function usePagedListings({
  location,
  waiting,
  enabled,
  category,
  search = '',
  reload = 0,
}: {
  location: { latitude: number; longitude: number } | null;
  waiting: boolean;
  enabled: boolean;
  category?: LibraryCategory;
  search?: string;
  reload?: number;
}) {
  const [query, setQuery] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const [items, setItems] = useState<DirectoryListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const page = useRef(0);
  const generation = useRef(0);
  const controllers = useRef(new Set<AbortController>());
  const moreBusy = useRef(false);
  const latitude = location?.latitude,
    longitude = location?.longitude;
  const serverSearch = latitude === undefined ? query : '';
  const read = useCallback(
    async (index: number, signal: AbortSignal): Promise<DirectoryListing[]> => {
      if (latitude !== undefined && longitude !== undefined) {
        const rows = await fetchNearbyVendors({
          latitude,
          longitude,
          category,
          radiusKm: 50,
          limit: PAGE_SIZE,
          offset: index * PAGE_SIZE,
          signal,
        });
        return rows.map(row => ({ ...row, locality: null }));
      }
      let request = supabase
        .from('published_listings')
        .select(
          'id,name,category,address_line_1,address_line_2,locality,city,state,postal_code,image_url',
        )
        .eq('is_active', true)
        .order('name', { ascending: true })
        .order('id', { ascending: true })
        .limit(PAGE_SIZE)
        .offset(index * PAGE_SIZE)
        .abortSignal(signal);
      if (category) request = request.eq('category', category);
      if (serverSearch) request = request.textSearch(serverSearch);
      const result = await request;
      if (result.error) throw result.error;
      return result.data ?? [];
    },
    [latitude, longitude, category, serverSearch],
  );
  useFocusEffect(
    useCallback(() => {
      const id = ++generation.current;
      if (waiting || !enabled) {
        setLoading(waiting);
        if (!enabled && !waiting) {
          setItems([]);
          setHasMore(false);
          setError(null);
        }
        return;
      }
      const controller = new AbortController();
      controllers.current.add(controller);
      setLoading(true);
      setError(null);
      setItems([]);
      setHasMore(false);
      read(0, controller.signal)
        .then(rows => {
          if (generation.current !== id || controller.signal.aborted) return;
          page.current = 0;
          setItems(rows);
          setHasMore(rows.length === PAGE_SIZE);
        })
        .catch(() => {
          if (!controller.signal.aborted && generation.current === id)
            setError('Could not load spaces. Please try again.');
        })
        .finally(() => {
          controllers.current.delete(controller);
          if (generation.current === id) setLoading(false);
        });
      return () => {
        ++generation.current;
        for (const pending of controllers.current) pending.abort();
        controllers.current.clear();
      };
      // Explicit retry intentionally reloads the same query.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [waiting, enabled, read, reload]),
  );
  const loadMore = async () => {
    if (!enabled || waiting || moreBusy.current || loading || !hasMore) return;
    moreBusy.current = true;
    setLoadingMore(true);
    const id = generation.current;
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const rows = await read(page.current + 1, controller.signal);
      if (id !== generation.current || controller.signal.aborted) return;
      page.current += 1;
      setItems(current => [
        ...new Map([...current, ...rows].map(row => [row.id, row])).values(),
      ]);
      setHasMore(rows.length === PAGE_SIZE);
      setError(null);
    } catch {
      if (!controller.signal.aborted && id === generation.current)
        setError('Could not load more spaces. Please try again.');
    } finally {
      controllers.current.delete(controller);
      moreBusy.current = false;
      setLoadingMore(false);
    }
  };
  return { items, loading, error, hasMore, loadingMore, loadMore };
}
