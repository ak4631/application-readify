import * as Keychain from 'react-native-keychain';
import { AppState } from 'react-native';
import { API_BASE_URL } from '@env';
import { requestJson } from './requestJson';
import { createCustomerAuthClient } from './customer-auth-client';
const service = 'in.zerotham.customer-auth.v1';

export const customerAuth = createCustomerAuthClient({
  async load() {
    const stored = await Keychain.getGenericPassword({ service });
    return stored ? stored.password : null;
  },
  async save(value) {
    if (value === null) {
      await Keychain.resetGenericPassword({ service });
      return;
    }
    const saved = await Keychain.setGenericPassword('session', value, {
      service,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    if (!saved) throw new Error('Could not save your session securely.');
  },
  async request(body) {
    if (!API_BASE_URL) throw new Error('API_BASE_URL is not configured.');
    const origin = new URL(API_BASE_URL);
    if (!__DEV__ && origin.protocol !== 'https:')
      throw new Error('Authentication requires HTTPS.');
    const { response, data } = await requestJson(
      `${API_BASE_URL.replace(/\/$/, '')}/api/customer/auth`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      20_000,
    );
    if (!response.ok) {
      const error = new Error(
        data.error ?? 'Authentication failed.',
      ) as Error & { status: number };
      error.status = response.status;
      throw error;
    }
    return data;
  },
});

// Refresh on returning to the foreground; API reads also refresh on demand.
AppState.addEventListener('change', state => {
  if (state === 'active') customerAuth.getSession().catch(() => {});
});
