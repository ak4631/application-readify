import {
  createCustomerAuthClient,
  type CustomerSession,
} from '../lib/customer-auth-client';
const makeSession = (suffix = 'a', expires = 2000): CustomerSession => ({
  access_token: `zca_${suffix.repeat(43)}`,
  refresh_token: `zcr_${suffix.repeat(43)}`,
  token_type: 'bearer',
  expires_in: 900,
  expires_at: expires,
  user: { id: 'customer', email: 'reader@example.com' },
});
function client(stored: CustomerSession | null = null) {
  let disk = stored ? JSON.stringify(stored) : null;
  const save = jest.fn(async (value: string | null) => {
    disk = value;
  });
  const request = jest.fn<Promise<any>, [Record<string, unknown>]>();
  const instance = createCustomerAuthClient({
    load: async () => disk,
    save,
    request,
    now: () => 1000_000,
  });
  return { instance, save, request, disk: () => disk };
}
test('persists sign in and serializes concurrent expired-session refreshes', async () => {
  const state = client(makeSession('a', 900));
  state.request.mockResolvedValue({ session: makeSession('b') });
  const values = await Promise.all([
    state.instance.getSession(),
    state.instance.getSession(),
    state.instance.getSession(),
  ]);
  expect(state.request).toHaveBeenCalledTimes(1);
  expect(state.request).toHaveBeenCalledWith({
    action: 'refresh',
    refreshToken: makeSession().refresh_token,
  });
  expect(
    values.every(
      value =>
        value.data.session?.access_token === makeSession('b').access_token,
    ),
  ).toBe(true);
  expect(JSON.parse(state.disk()!)).toEqual(makeSession('b'));
});
test('retains secure credentials after a temporary refresh failure and clears definitive rejections', async () => {
  const original = makeSession('a', 900),
    state = client(original);
  state.request.mockRejectedValueOnce(new Error('offline'));
  await expect(state.instance.getSession()).rejects.toThrow('offline');
  expect(JSON.parse(state.disk()!)).toEqual(original);
  state.request.mockRejectedValueOnce(
    Object.assign(new Error('revoked'), { status: 401 }),
  );
  expect((await state.instance.getSession()).data.session).toBeNull();
  expect(state.disk()).toBeNull();
});
test('a queued logout revokes the rotated session and cannot be overwritten by refresh', async () => {
  const state = client(makeSession('a', 900));
  state.request
    .mockResolvedValueOnce({ session: makeSession('b') })
    .mockResolvedValueOnce({ success: true });
  await Promise.all([state.instance.getSession(), state.instance.signOut()]);
  expect(state.request.mock.calls[1][0]).toEqual({
    action: 'logout',
    refreshToken: makeSession('b').refresh_token,
  });
  expect((await state.instance.getSession()).data.session).toBeNull();
  expect(state.disk()).toBeNull();
});
test('recovery verifies and changes the password in one request before emitting a signed-in event', async () => {
  const state = client(),
    listener = jest.fn();
  state.instance.onAuthStateChange(listener);
  state.request.mockResolvedValue({ session: makeSession() });
  const input = {
    email: 'reader@example.com',
    code: '012345',
    password: 'new-password',
  };
  expect((await state.instance.resetPassword(input)).error).toBeNull();
  expect(state.request).toHaveBeenCalledWith({
    action: 'reset_password',
    ...input,
  });
  expect(listener).toHaveBeenCalledWith('SIGNED_IN', makeSession());
});
test('refuses malformed sessions instead of persisting them', async () => {
  const state = client();
  state.request.mockResolvedValue({ session: { access_token: 'untrusted' } });
  const result = await state.instance.signInWithPassword({
    email: 'reader@example.com',
    password: 'password',
  });
  expect(result.error?.message).toContain('invalid session');
  expect(state.save).not.toHaveBeenCalled();
});
