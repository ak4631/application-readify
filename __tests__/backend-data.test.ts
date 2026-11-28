import { createBackendDataClient } from '../lib/backend-data';
const request = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  globalThis.fetch = request;
});
test('routes existing discovery queries to the backend with filters and ordering', async () => {
  request.mockResolvedValue({
    ok: true,
    json: async () => [{ id: 'listing' }],
  });
  const client = createBackendDataClient(async () => null);
  const result = await client
    .from('published_listings')
    .select('id,name')
    .eq('category', 'library')
    .gt('review_count', 0)
    .order('average_rating', { ascending: false })
    .limit(4);
  expect(result.data).toEqual([{ id: 'listing' }]);
  const [url, options] = request.mock.calls[0];
  expect(url).toBe('https://api.test.invalid/api/customer/data');
  expect(options.headers.Authorization).toBeUndefined();
  expect(JSON.parse(options.body)).toMatchObject({
    table: 'published_listings',
    filters: [
      { column: 'category', op: 'eq', value: 'library' },
      { column: 'review_count', op: 'gt', value: 0 },
    ],
    limit: 4,
  });
});
test('forwards the verified-session token for customer writes and RPCs', async () => {
  request.mockResolvedValue({ ok: true, json: async () => null });
  const client = createBackendDataClient(async () => 'verified-token');
  await client.from('profiles').upsert({ id: 'customer', full_name: 'Reader' });
  await client.rpc('mark_customer_notification_read', { p_id: 'notification' });
  expect(request.mock.calls[0][1].headers.Authorization).toBe(
    'Bearer verified-token',
  );
  expect(request.mock.calls[1][0]).toBe(
    'https://api.test.invalid/api/customer/rpc',
  );
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    name: 'mark_customer_notification_read',
    args: { p_id: 'notification' },
  });
});
test('retains the existing data/error result contract on API failures', async () => {
  request.mockResolvedValue({
    ok: false,
    json: async () => ({ error: 'Not authenticated' }),
  });
  const result = await createBackendDataClient(async () => null)
    .from('profiles')
    .single();
  expect(result.data).toBeNull();
  expect(result.error?.message).toBe('Not authenticated');
});

test('public discovery skips the auth session and sends no authorization header', async () => {
  request.mockResolvedValue({ ok: true, json: async () => [] });
  const token = jest.fn(async () => 'session-token');
  await createBackendDataClient(token)
    .from('service_catalog')
    .select('id,enabled');
  expect(token).not.toHaveBeenCalled();
  expect(request.mock.calls[0][1].headers.Authorization).toBeUndefined();
});

test('public nearby and availability RPCs skip token lookup while banners keep customer context', async () => {
  request.mockResolvedValue({ ok: true, json: async () => [] });
  const token = jest.fn(async () => 'session-token');
  const client = createBackendDataClient(token);
  for (const name of [
    'nearby_vendors',
    'get_slot_availability',
    'get_purchase_options',
  ]) {
    await client.rpc(name, {});
  }
  expect(token).not.toHaveBeenCalled();
  for (const [, options] of request.mock.calls)
    expect(options.headers.Authorization).toBeUndefined();
  await client.rpc('get_promotional_banners', { p_use_saved_location: false });
  expect(token).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[3][1].headers.Authorization).toBe(
    'Bearer session-token',
  );
});
