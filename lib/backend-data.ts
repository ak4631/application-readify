import { API_BASE_URL } from '@env';
import { requestJson } from './requestJson';
import { cachedRead, invalidateReads } from './readCache';

// These reads are public on the backend and do not require session refresh or
// an additional identity-provider round trip on every discovery request.
const publicTables = new Set([
  'published_listings',
  'listing_plans',
  'listing_reviews',
  'service_catalog',
]);

const publicRpcs = new Set([
  'nearby_vendors',
  'get_slot_availability',
  'get_purchase_options',
]);

// Preserve the existing untyped Supabase row contract at the transport boundary.
type Row = any;
type ApiError = Error & { code?: string; details?: string; hint?: string };
type Result<T = Row[]> = { data: T | null; error: ApiError | null };
type Filter = { column: string; op: 'eq' | 'in' | 'gt'; value: unknown };
type Query = {
  table: string;
  action: 'select' | 'upsert' | 'delete';
  columns: string;
  search?: string;
  filters: Filter[];
  order: { column: string; ascending: boolean; nullsFirst?: boolean }[];
  limit?: number;
  offset?: number;
  single?: 'single' | 'maybeSingle';
  values?: Row;
};

// Matches the small query interface used by this app. Only the backend's
// allowlisted views and functions are available; auth uses the same backend.
export function createBackendDataClient(
  getToken: () => Promise<string | null>,
) {
  async function request<T = Row[]>(
    path: string,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<Result<T>> {
    try {
      if (!API_BASE_URL) throw new Error('API_BASE_URL is not configured.');
      const query = body as {
        table?: string;
        action?: string;
        name?: string;
      };
      const publicRead =
        path === 'data' &&
        query.action === 'select' &&
        publicTables.has(query.table ?? '');
      const publicRpc = path === 'rpc' && publicRpcs.has(query.name ?? '');
      const token = publicRead || publicRpc ? null : await getToken();
      const read =
        (path === 'data' && query.action === 'select') ||
        (path === 'rpc' &&
          (publicRpcs.has(query.name ?? '') ||
            query.name === 'get_promotional_banners'));
      const baseUrl = API_BASE_URL.replace(/\/$/, '');
      const load = async () => {
        const { response, data } = await requestJson(
          `${baseUrl}/api/customer/${path}`,
          {
            method: 'POST',
            signal,
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify(body),
          },
        );
        if (!response.ok) throw new Error(data.error ?? 'Request failed.');
        return data as T;
      };
      if (!read) invalidateReads();
      try {
        // Availability must be fresh. Abortable reads are owned by their caller.
        const ttl =
          query.table === 'service_catalog'
            ? 60_000
            : query.table === 'listing_plans'
            ? 30_000
            : 15_000;
        const data =
          read &&
          !signal &&
          query.name !== 'get_purchase_options' &&
          query.name !== 'get_slot_availability'
            ? await cachedRead(
                JSON.stringify([API_BASE_URL, token, path, body]),
                ttl,
                load,
              )
            : await load();
        return { data, error: null };
      } finally {
        if (!read) invalidateReads();
      }
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Request failed.'),
      };
    }
  }
  class DataQuery<TData = Row[]> implements PromiseLike<Result<TData>> {
    private query: Query;
    private signal?: AbortSignal;
    constructor(table: string) {
      this.query = {
        table,
        action: 'select',
        columns: '*',
        filters: [],
        order: [],
      };
    }
    select(columns = '*') {
      this.query.columns = columns;
      return this;
    }
    eq(column: string, value: unknown) {
      this.query.filters.push({ column, op: 'eq', value });
      return this;
    }
    in(column: string, value: string[]) {
      this.query.filters.push({ column, op: 'in', value });
      return this;
    }
    gt(column: string, value: unknown) {
      this.query.filters.push({ column, op: 'gt', value });
      return this;
    }
    order(
      column: string,
      options: { ascending?: boolean; nullsFirst?: boolean } = {},
    ) {
      this.query.order.push({
        column,
        ascending: options.ascending ?? true,
        ...(options.nullsFirst === undefined
          ? {}
          : { nullsFirst: options.nullsFirst }),
      });
      return this;
    }
    limit(limit: number) {
      this.query.limit = limit;
      return this;
    }
    textSearch(search: string) {
      this.query.search = search;
      return this;
    }
    offset(offset: number) {
      this.query.offset = offset;
      return this;
    }
    abortSignal(signal: AbortSignal) {
      this.signal = signal;
      return this;
    }
    single() {
      this.query.single = 'single';
      return this as unknown as DataQuery<Row>;
    }
    maybeSingle() {
      this.query.single = 'maybeSingle';
      return this as unknown as DataQuery<Row>;
    }
    upsert(values: Row, _options?: Record<string, unknown>) {
      this.query.action = 'upsert';
      this.query.values = values;
      return this;
    }
    delete() {
      this.query.action = 'delete';
      return this;
    }
    then<T = Result<TData>, E = never>(
      onfulfilled?: ((value: Result<TData>) => T | PromiseLike<T>) | null,
      onrejected?: ((reason: any) => E | PromiseLike<E>) | null,
    ): PromiseLike<T | E> {
      return request<TData>('data', this.query, this.signal).then(
        onfulfilled,
        onrejected,
      );
    }
  }
  return {
    from: (table: string) => new DataQuery(table),
    rpc: (name: string, args: Row = {}, options?: { signal?: AbortSignal }) =>
      request('rpc', { name, args }, options?.signal),
  };
}
