import { cancelPurchase, customerRequest } from './checkout';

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

export async function fetchSubscriptions(page = 1): Promise<Subscription[]> {
  const rows = await customerRequest<Subscription[]>(
    `history?kind=subscriptions&limit=50&offset=${(page - 1) * 50}`,
    'GET',
  );
  return rows.map(row => ({ ...row, total_amount: Number(row.total_amount) }));
}

export async function fetchActiveSubscription(
  vendorId: string,
): Promise<Subscription | null> {
  const rows = await customerRequest<Subscription[]>(
    `history?kind=subscriptions&vendorId=${encodeURIComponent(
      vendorId,
    )}&status=active&limit=1`,
    'GET',
  );
  return rows[0]
    ? { ...rows[0], total_amount: Number(rows[0].total_amount) }
    : null;
}

export async function cancelSubscription(subscriptionId: string) {
  await cancelPurchase(subscriptionId);
}
