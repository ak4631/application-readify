import { PermissionsAndroid, Platform } from 'react-native';
import {
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import {
  getPushToken,
  requestPushPermission,
  watchForegroundMessages,
  registerBackgroundPushHandler,
  watchNotificationOpens,
  getLaunchNotification,
} from '../lib/push.android';
const originalVersion = Platform.Version;
afterEach(() => {
  Object.defineProperty(Platform, 'Version', {
    configurable: true,
    value: originalVersion,
  });
  jest.restoreAllMocks();
});
test('requests notification permission on Android 13+ and honours denial', async () => {
  Object.defineProperty(Platform, 'Version', { configurable: true, value: 33 });
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
  expect(await requestPushPermission()).toBe(false);
  expect(PermissionsAndroid.request).toHaveBeenCalledWith(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
});
test('does not request a runtime permission on older Android versions', async () => {
  Object.defineProperty(Platform, 'Version', { configurable: true, value: 32 });
  const request = jest.spyOn(PermissionsAndroid, 'request');
  expect(await requestPushPermission()).toBe(true);
  expect(request).not.toHaveBeenCalled();
});
test('gets a token from the native Firebase app and registers the background handler', async () => {
  expect(await getPushToken()).toBe('test-firebase-device-token');
  expect(getMessaging).toHaveBeenCalled();
  expect(getToken).toHaveBeenCalled();
  registerBackgroundPushHandler();
  expect(setBackgroundMessageHandler).toHaveBeenCalled();
});
test('foreground messages are forwarded to the in-app notification UI', () => {
  const listener = jest.fn();
  watchForegroundMessages(listener);
  const callback = jest.mocked(onMessage).mock.calls.at(-1)![1];
  callback({ notification: { title: 'Reminder', body: 'Starts soon' } } as any);
  expect(listener).toHaveBeenCalledWith({
    title: 'Reminder',
    body: 'Starts soon',
  });
});

test('preserves the notification ID for foreground, background and launch taps', async () => {
  const listener = jest.fn();
  watchForegroundMessages(listener);
  jest
    .mocked(onMessage)
    .mock.calls.at(-1)![1]({
      notification: { title: 'Offer', body: 'Save' },
      data: { notificationId: 'campaign-notice' },
    } as any);
  expect(listener).toHaveBeenCalledWith({
    title: 'Offer',
    body: 'Save',
    notificationId: 'campaign-notice',
  });
  watchNotificationOpens(listener);
  jest
    .mocked(onNotificationOpenedApp)
    .mock.calls.at(-1)![1]({
      data: { notificationId: 'campaign-notice' },
    } as any);
  expect(listener).toHaveBeenCalledWith('campaign-notice');
  jest
    .mocked(getInitialNotification)
    .mockResolvedValueOnce({
      data: { notificationId: 'campaign-notice' },
    } as any);
  expect(await getLaunchNotification()).toBe('campaign-notice');
});
