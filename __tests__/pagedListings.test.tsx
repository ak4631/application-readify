import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { usePagedListings } from '../hooks/usePagedListings';
const mockRead = jest.fn();
const mockNearby = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => unknown) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../lib/discovery', () => ({
  fetchNearbyVendors: (args: unknown) => mockNearby(args),
}));
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const input: any = { table, filters: [], order: [] };
      const query: any = {
        select: (columns: string) => {
          input.columns = columns;
          return query;
        },
        eq: (column: string, value: unknown) => {
          input.filters.push({ column, value });
          return query;
        },
        order: (column: string, value: unknown) => {
          input.order.push({ column, value });
          return query;
        },
        limit: (value: number) => {
          input.limit = value;
          return query;
        },
        offset: (value: number) => {
          input.offset = value;
          return query;
        },
        textSearch: (value: string) => {
          input.search = value;
          return query;
        },
        abortSignal: (value: AbortSignal) => {
          input.signal = value;
          return query;
        },
        then: (resolve: unknown, reject: unknown) =>
          mockRead(input).then(resolve, reject),
      };
      return query;
    },
  },
}));
let latest: ReturnType<typeof usePagedListings>;
function Probe(props: {
  waiting: boolean;
  search?: string;
  location?: { latitude: number; longitude: number } | null;
}) {
  latest = usePagedListings({
    location: props.location ?? null,
    waiting: props.waiting,
    enabled: true,
    category: 'library',
    search: props.search,
  });
  return null;
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockRead.mockResolvedValue({ data: [], error: null });
  mockNearby.mockResolvedValue([]);
});
afterEach(() => jest.useRealTimers());
test('waits for location and requests exactly one discovery path', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe waiting />);
  });
  expect(mockRead).not.toHaveBeenCalled();
  expect(mockNearby).not.toHaveBeenCalled();
  await act(async () => {
    screen.update(
      <Probe waiting={false} location={{ latitude: 23, longitude: 72 }} />,
    );
  });
  expect(mockNearby).toHaveBeenCalledTimes(1);
  expect(mockRead).not.toHaveBeenCalled();
  expect(mockNearby).toHaveBeenCalledWith(
    expect.objectContaining({ limit: 30, offset: 0 }),
  );
  await act(async () => screen.unmount());
});
test('loads small directory pages with only card fields and a stable order', async () => {
  mockRead
    .mockResolvedValueOnce({
      data: Array.from({ length: 30 }, (_, i) => ({
        id: String(i),
        name: String(i),
      })),
      error: null,
    })
    .mockResolvedValueOnce({ data: [{ id: '30', name: 'Next' }], error: null });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe waiting={false} />);
  });
  expect(latest.items).toHaveLength(30);
  expect(latest.hasMore).toBe(true);
  expect(mockRead.mock.calls[0][0]).toMatchObject({
    limit: 30,
    offset: 0,
    order: [
      { column: 'name', value: { ascending: true } },
      { column: 'id', value: { ascending: true } },
    ],
  });
  expect(mockRead.mock.calls[0][0].columns).not.toContain('description');
  await act(async () => {
    await latest.loadMore();
  });
  expect(mockRead.mock.calls[1][0].offset).toBe(30);
  expect(latest.items).toHaveLength(31);
  expect(latest.hasMore).toBe(false);
  await act(async () => screen.unmount());
});
test('debounces directory search and forwards it to the server', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe waiting={false} />);
  });
  await act(async () => {
    screen.update(<Probe waiting={false} search="q" />);
  });
  await act(async () => {
    screen.update(<Probe waiting={false} search="quiet" />);
  });
  expect(mockRead).toHaveBeenCalledTimes(1);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(mockRead).toHaveBeenCalledTimes(2);
  expect(mockRead.mock.calls[1][0].search).toBe('quiet');
  await act(async () => screen.unmount());
});

test('aborts in-flight directory work when its query is superseded', async () => {
  let finish!: (value: unknown) => void;
  mockRead.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe waiting={false} />);
  });
  await act(async () => {
    screen.update(<Probe waiting={false} search="new" />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(250);
  });
  expect(mockRead.mock.calls[0][0].signal.aborted).toBe(true);
  await act(async () => {
    finish({ data: [{ id: 'stale' }], error: null });
  });
  expect(latest.items).toEqual([]);
  await act(async () => screen.unmount());
});
