import { supabase } from './supabase';
import { cancelPurchase } from './checkout';

export type Subscription = {
  id: string;
  vendor_id: string;
  library_name: string;
  plan_id: string;
  plan_name: string;
  start_date: string;
  end_date: string;
  total_amount: number;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  created_at: string;
  payment_status?: string;
  payment_method?: string;
  payment_deadline?: string;
  slot_start?: string | null;
  slot_hours?: number | null;
  // The seat the server assigned (library vendors only) -- shown so the
  // customer knows where to sit, never something they picked themselves.
  seat_number?: string | null;
};

// Reads/writes go through public.customer_subscriptions / the RPCs below
// rather than a table, since the real subscriptions live in
// admin.subscriptions (the schema the admin portal manages) and that schema
// isn't exposed to PostgREST.
export async function fetchSubscriptions(): Promise<Subscription[]> {
  const { data, error } = await supabase
    .from('customer_subscriptions')
    .select(
      'id, vendor_id, library_name, plan_id, plan_name, start_date, end_date, total_amount, status, created_at, slot_start, slot_hours, seat_number',
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  const payments = await supabase
    .from('customer_payment_orders')
    .select('target_id,status,payment_method,expires_at');
  if (payments.error) throw payments.error;
  return ((data ?? []) as any[]).map(row => ({
    payment_status: payments.data?.find(payment => payment.target_id === row.id)
      ?.status,
    payment_method: payments.data?.find(payment => payment.target_id === row.id)
      ?.payment_method,
    payment_deadline: payments.data?.find(
      payment => payment.target_id === row.id,
    )?.expires_at,
    ...row,
    total_amount: Number(row.total_amount),
  })) as Subscription[];
}

export async function fetchActiveSubscription(
  vendorId: string,
): Promise<Subscription | null> {
  const subscriptions = await fetchSubscriptions();
  return (
    subscriptions.find(
      s => s.vendor_id === vendorId && s.status === 'active',
    ) ?? null
  );
}

export async function cancelSubscription(subscriptionId: string) {
  await cancelPurchase(subscriptionId);
}
