import { PermissionsAndroid, Platform } from 'react-native';
import {
  getMessaging,
  getToken,
  deleteToken,
  onMessage,
  onTokenRefresh,
  onNotificationOpenedApp,
  getInitialNotification,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
export type PushMessage = {
  title: string;
  body: string;
  notificationId?: string;
};
export const pushSupported = true;
export async function requestPushPermission() {
  if (Number(Platform.Version) < 33) return true;
  if (
    await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    )
  )
    return true;
  return (
    (await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    )) === PermissionsAndroid.RESULTS.GRANTED
  );
}
export const getPushToken = () => getToken(getMessaging());
export const deletePushToken = () => deleteToken(getMessaging());
export const watchPushToken = (callback: (token: string) => void) =>
  onTokenRefresh(getMessaging(), callback);
export const watchForegroundMessages = (
  callback: (message: PushMessage) => void,
) =>
  onMessage(getMessaging(), message => {
    if (message.notification)
      callback({
        title: message.notification.title ?? 'ZEROTHAM',
        body: message.notification.body ?? '',
        notificationId:
          typeof message.data?.notificationId === 'string'
            ? message.data.notificationId
            : undefined,
      });
  });
export const watchNotificationOpens = (
  callback: (notificationId?: string) => void,
) =>
  onNotificationOpenedApp(getMessaging(), message =>
    callback(
      typeof message.data?.notificationId === 'string'
        ? message.data.notificationId
        : undefined,
    ),
  );
export async function getLaunchNotification() {
  const message = await getInitialNotification(getMessaging());
  return message
    ? typeof message.data?.notificationId === 'string'
      ? message.data.notificationId
      : true
    : false;
}
export function registerBackgroundPushHandler() {
  // Android displays notification payloads while backgrounded; the inbox is server-owned.
  setBackgroundMessageHandler(getMessaging(), async () => {});
}
