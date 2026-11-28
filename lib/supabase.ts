import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { createBackendDataClient } from './backend-data';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@env';

if (!SUPABASE_URL) {
  throw new Error('Missing SUPABASE_URL');
}

if (!SUPABASE_PUBLISHABLE_KEY) {
  throw new Error('Missing SUPABASE_PUBLISHABLE_KEY');
}

const authClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

const backend = createBackendDataClient(async () => {
  const { data } = await authClient.auth.getSession();
  return data.session?.access_token ?? null;
});
export const supabase = {
  auth: authClient.auth,
  from: backend.from,
  rpc: backend.rpc,
};
