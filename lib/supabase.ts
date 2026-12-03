import 'react-native-url-polyfill/auto';
import { customerAuth } from './customer-auth';
import { createBackendDataClient } from './backend-data';

const backend = createBackendDataClient(async () => {
  const { data } = await customerAuth.getSession();
  return data.session?.access_token ?? null;
});
export const supabase = {
  // Historical compatibility name for existing screen/query imports. All
  // authentication and data requests now go to our backend; no Supabase SDK.
  auth: customerAuth,
  from: backend.from,
  rpc: backend.rpc,
};
