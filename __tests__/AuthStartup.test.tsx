import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
const session = { access_token: 'token', user: { id: 'customer' } };
const query = jest.fn();
let latest: ReturnType<typeof useAuth>;
function Probe() {
  latest = useAuth();
  return null;
}
beforeEach(() => {
  jest.clearAllMocks();
  (supabase as any).from = query;
  const chain = {
    select: () => chain,
    eq: () => chain,
    single: async () => ({ data: { id: 'customer', full_name: 'Reader' } }),
  };
  query.mockReturnValue(chain);
  (supabase.auth.getSession as jest.Mock).mockResolvedValue({
    data: { session: null },
  });
});
test('auth callbacks update state without starting API work inside the callback', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
  const callback = (supabase.auth.onAuthStateChange as jest.Mock).mock
    .calls[0][0];
  await act(async () => {
    callback('SIGNED_IN', session);
    expect(query).not.toHaveBeenCalled();
  });
  expect(query).toHaveBeenCalledTimes(1);
  await act(async () =>
    callback('TOKEN_REFRESHED', { ...session, access_token: 'refreshed' }),
  );
  expect(query).toHaveBeenCalledTimes(1);
  expect(latest.initializing).toBe(false);
  await act(async () => screen.unmount());
});
test('a delayed initial read cannot overwrite a newer signed-in session', async () => {
  let finish!: (value: unknown) => void;
  (supabase.auth.getSession as jest.Mock).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
  const callback = (supabase.auth.onAuthStateChange as jest.Mock).mock
    .calls[0][0];
  await act(async () => callback('SIGNED_IN', session));
  await act(async () => finish({ data: { session: null } }));
  expect(latest.session?.user.id).toBe('customer');
  await act(async () => screen.unmount());
});
test('a failed initial session read exits the splash state', async () => {
  (supabase.auth.getSession as jest.Mock).mockRejectedValue(
    new Error('offline'),
  );
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
  expect(latest.initializing).toBe(false);
  await act(async () => screen.unmount());
});
