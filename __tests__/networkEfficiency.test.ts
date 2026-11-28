import { cachedRead, invalidateReads } from '../lib/readCache';
import { mapLimited } from '../lib/requestQueue';
import { createBackendDataClient } from '../lib/backend-data';
beforeEach(() => {
  invalidateReads();
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});
test('shares concurrent reads, expires results and never caches failures', async () => {
  const load = jest.fn(async () => ({ id: 'catalog' }));
  const [a, b] = await Promise.all([
    cachedRead('catalog', 1000, load),
    cachedRead('catalog', 1000, load),
  ]);
  expect(a).toEqual(b);
  expect(load).toHaveBeenCalledTimes(1);
  await cachedRead('catalog', 1000, load);
  expect(load).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1001);
  await cachedRead('catalog', 1000, load);
  expect(load).toHaveBeenCalledTimes(2);
  const failed = jest.fn(async () => {
    throw new Error('offline');
  });
  await expect(cachedRead('failure', 1000, failed)).rejects.toThrow('offline');
  await expect(cachedRead('failure', 1000, failed)).rejects.toThrow('offline');
  expect(failed).toHaveBeenCalledTimes(2);
});
test('a read started before a write cannot refill the cache with stale data', async () => {
  let complete!: (value: string) => void;
  const old = cachedRead(
    'profile',
    1000,
    () =>
      new Promise<string>(resolve => {
        complete = resolve;
      }),
  );
  await Promise.resolve();
  invalidateReads();
  await cachedRead('profile', 1000, async () => 'updated');
  complete('stale');
  await old;
  expect(await cachedRead('profile', 1000, async () => 'unexpected')).toBe(
    'updated',
  );
});
test('private reads stay session-scoped and writes invalidate prior results', async () => {
  let token = 'alice';
  const request = jest.fn(async () => ({
    ok: true,
    json: async () => [{ owner: token }],
  }));
  globalThis.fetch = request as unknown as typeof fetch;
  const client = createBackendDataClient(async () => token);
  const read = () => client.from('profiles').select('id,full_name').single();
  await read();
  await read();
  expect(request).toHaveBeenCalledTimes(1);
  token = 'bob';
  await read();
  expect(request).toHaveBeenCalledTimes(2);
  await client.from('profiles').upsert({ full_name: 'Changed' });
  await read();
  expect(request).toHaveBeenCalledTimes(4);
});
test('catalog reads from separate consumers share a single request', async () => {
  const request = jest.fn(async () => ({
    ok: true,
    json: async () => [{ id: 'library', enabled: true }],
  }));
  globalThis.fetch = request as unknown as typeof fetch;
  const a = createBackendDataClient(async () => null),
    b = createBackendDataClient(async () => null);
  await Promise.all([
    a.from('service_catalog').select('id, enabled'),
    b.from('service_catalog').select('id, enabled'),
  ]);
  expect(request).toHaveBeenCalledTimes(1);
});
test('calendar calculations never exceed two in-flight calls', async () => {
  let active = 0,
    peak = 0;
  const result = mapLimited(
    Array.from({ length: 14 }, (_, i) => i),
    2,
    new AbortController().signal,
    async value => {
      peak = Math.max(peak, ++active);
      await new Promise<void>(resolve => setTimeout(resolve, 10));
      active--;
      return value;
    },
  );
  await jest.advanceTimersByTimeAsync(100);
  expect(await result).toHaveLength(14);
  expect(peak).toBe(2);
});
test('aborting a calendar batch prevents queued dates from starting', async () => {
  const controller = new AbortController();
  const load = jest.fn(async value => {
    await new Promise<void>(resolve => setTimeout(resolve, 10));
    return value;
  });
  const result = mapLimited([1, 2, 3, 4, 5], 2, controller.signal, load).catch(
    error => error,
  );
  expect(load).toHaveBeenCalledTimes(2);
  controller.abort();
  await jest.advanceTimersByTimeAsync(100);
  expect((await result).name).toBe('AbortError');
  expect(load).toHaveBeenCalledTimes(2);
});
