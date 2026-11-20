import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { PushProvider, usePush } from '../context/PushContext';
import { supabase } from '../lib/supabase';
import { deletePushToken, requestPushPermission } from '../lib/push';
const mockAlert = { alert: jest.fn() };
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    session: { user: { id: 'customer' } },
    initializing: false,
  }),
}));
jest.mock('../context/DialogContext', () => ({ useAppAlert: () => mockAlert }));
jest.mock('../navigation/pushNavigation', () => ({ openPushInbox: jest.fn() }));
jest.mock('../lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));
jest.mock('../lib/push', () => ({
  pushSupported: true,
  requestPushPermission: jest.fn(async () => true),
  getPushToken: jest.fn(async () => 'test-device-token'),
  deletePushToken: jest.fn(async () => {}),
  getLaunchNotification: jest.fn(async () => false),
  watchPushToken: jest.fn(() => jest.fn()),
  watchForegroundMessages: jest.fn(() => jest.fn()),
  watchNotificationOpens: jest.fn(() => jest.fn()),
}));
let api!: ReturnType<typeof usePush>;
function Probe() {
  api = usePush();
  return <Text>{api.status}</Text>;
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(requestPushPermission).mockResolvedValue(true);
  jest.mocked(supabase.rpc).mockResolvedValue({ error: null } as any);
});
test('registers the device for the signed-in customer', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <PushProvider>
        <Probe />
      </PushProvider>,
    );
  });
  expect(api.status).toBe('enabled');
  expect(api.token).toBe('test-device-token');
  expect(supabase.rpc).toHaveBeenCalledWith('register_customer_push_token', {
    p_token: 'test-device-token',
  });
  await act(async () => screen.unmount());
});
test('revokes the native token even if the server unregister request fails', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <PushProvider>
        <Probe />
      </PushProvider>,
    );
  });
  jest.mocked(supabase.rpc).mockRejectedValueOnce(new Error('offline'));
  await act(async () => {
    await api.disconnect();
  });
  expect(deletePushToken).toHaveBeenCalled();
  expect(api.token).toBeNull();
  await act(async () => screen.unmount());
});
test('does not register when notification permission is denied', async () => {
  jest.mocked(requestPushPermission).mockResolvedValue(false);
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <PushProvider>
        <Probe />
      </PushProvider>,
    );
  });
  expect(api.status).toBe('denied');
  expect(supabase.rpc).not.toHaveBeenCalledWith(
    'register_customer_push_token',
    expect.anything(),
  );
  await act(async () => screen.unmount());
});
