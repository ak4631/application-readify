import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { useAppAlert } from './DialogContext';
import { supabase } from '../lib/supabase';
import {
  deletePushToken,
  getLaunchNotification,
  getPushToken,
  pushSupported,
  requestPushPermission,
  watchForegroundMessages,
  watchNotificationOpens,
  watchPushToken,
} from '../lib/push';
import { openPushInbox } from '../navigation/pushNavigation';
type PushStatus = 'unsupported' | 'idle' | 'enabled' | 'denied' | 'error';
type PushApi = {
  status: PushStatus;
  token: string | null;
  retry: () => void;
  disconnect: () => Promise<void>;
};
const Context = createContext<PushApi>({
  status: 'unsupported',
  token: null,
  retry: () => {},
  disconnect: async () => {},
});
export const usePush = () => useContext(Context);
export function PushProvider({ children }: PropsWithChildren) {
  const { session, initializing } = useAuth();
  const userId = session?.user.id;
  const Alert = useAppAlert();
  const [status, setStatus] = useState<PushStatus>(
    pushSupported ? 'idle' : 'unsupported',
  );
  const [token, setToken] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const currentToken = useRef<string | null>(null);
  const disconnected = useRef(false);
  const registered = useRef<{
    userId: string;
    token: string;
    at: number;
  } | null>(null);
  const registering = useRef<{
    userId: string;
    token: string;
    promise: Promise<void>;
  } | null>(null);
  const retry = useCallback(() => setVersion(value => value + 1), []);
  const disconnect = useCallback(async () => {
    if (!pushSupported) return;
    disconnected.current = true;
    const old = currentToken.current;
    // Complete before signing out so the unregister RPC still has customer auth.
    let serverRemoved = false;
    try {
      if (old) {
        const result = await supabase.rpc('unregister_customer_push_token', {
          p_token: old,
        });
        serverRemoved = !result.error;
      }
    } catch {
      /* Token deletion below also revokes delivery when offline. */
    }
    try {
      await deletePushToken();
    } catch (error) {
      if (!serverRemoved) throw error;
    }
    registered.current = null;
    currentToken.current = null;
    setToken(null);
    setStatus('idle');
  }, []);
  useEffect(() => {
    if (!pushSupported || initializing) return;
    if (!userId) {
      registered.current = null;
      currentToken.current = null;
      setToken(null);
      setStatus('idle');
      deletePushToken().catch(() => {});
      return;
    }
    let active = true;
    disconnected.current = false;
    setStatus('idle');
    const sync = async (value: string) => {
      if (!active || disconnected.current) return;
      const old = currentToken.current;
      if (old && old !== value)
        await supabase.rpc('unregister_customer_push_token', { p_token: old });
      if (!active || disconnected.current) return;
      currentToken.current = value;
      setToken(value);
      if (
        registered.current?.userId === userId &&
        registered.current.token === value &&
        Date.now() - registered.current.at < 6 * 60 * 60 * 1000
      ) {
        if (active) setStatus('enabled');
        return;
      }
      const ongoing = registering.current;
      const promise =
        ongoing?.userId === userId && ongoing.token === value
          ? ongoing.promise
          : (async () => {
              const result = await supabase.rpc(
                'register_customer_push_token',
                { p_token: value },
              );
              if (result.error) throw result.error;
            })();
      registering.current = { userId, token: value, promise };
      try {
        await promise;
        if (active && !disconnected.current) {
          registered.current = { userId, token: value, at: Date.now() };
          setStatus('enabled');
        }
      } finally {
        if (registering.current?.promise === promise)
          registering.current = null;
      }
    };
    const enable = async () => {
      try {
        if (!(await requestPushPermission())) {
          if (active) {
            await disconnect();
            disconnected.current = false;
            setStatus('denied');
          }
          return;
        }
        if (!active) return;
        disconnected.current = false;
        await sync(await getPushToken());
      } catch {
        if (active) setStatus('error');
      }
    };
    const stopToken = watchPushToken(value => {
      sync(value).catch(() => {
        if (active) setStatus('error');
      });
    });
    const stopMessage = watchForegroundMessages(message => {
      if (!active || disconnected.current) return;
      Alert.alert(message.title, message.body, [
        { text: 'Dismiss', style: 'cancel' },
        {
          text: 'View notification',
          onPress: () => openPushInbox(message.notificationId),
        },
      ]);
    });
    const stopOpen = watchNotificationOpens(notificationId => {
      if (active) openPushInbox(notificationId);
    });
    getLaunchNotification()
      .then(opened => {
        if (active && opened)
          openPushInbox(typeof opened === 'string' ? opened : undefined);
      })
      .catch(() => {});
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active' && !disconnected.current) enable();
    });
    enable();
    return () => {
      active = false;
      stopToken();
      stopMessage();
      stopOpen();
      appState.remove();
    };
    // An explicit retry recreates listeners and repeats registration after a failed network request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, initializing, version, disconnect, Alert]);
  return (
    <Context.Provider value={{ status, token, retry, disconnect }}>
      {children}
    </Context.Provider>
  );
}
