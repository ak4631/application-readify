// Android is configured in push.android.ts. iOS needs separate Firebase/APNs setup.
export type PushMessage = {
  title: string;
  body: string;
  notificationId?: string;
};
export const pushSupported = false;
export const requestPushPermission = async () => false;
export const getPushToken = async () => '';
export const deletePushToken = async () => {};
export const watchPushToken = (_callback: (token: string) => void) => () => {};
export const watchForegroundMessages =
  (_callback: (message: PushMessage) => void) => () => {};
export const watchNotificationOpens =
  (_callback: (notificationId?: string) => void) => () => {};
export const getLaunchNotification = async () => false;
export function registerBackgroundPushHandler() {}
