import { membershipCardStatus, type MembershipCard } from './membershipCards';
import type { Subscription } from './subscriptions';

export type PassEntry = {
  id: string;
  card?: MembershipCard;
  subscription?: Subscription;
};
export type PassFilter = 'All' | 'Active' | 'Upcoming' | 'Pending' | 'Past';
export function mergePasses(
  cards: MembershipCard[],
  subscriptions: Subscription[],
): PassEntry[] {
  const covered = new Set(cards.map(card => card.target_id));
  return [
    ...cards.map(card => ({
      id: card.target_id,
      card,
      subscription: subscriptions.find(sub => sub.id === card.target_id),
    })),
    ...subscriptions
      .filter(sub => !covered.has(sub.id))
      .map(subscription => ({ id: subscription.id, subscription })),
  ];
}
export function passStatus(entry: PassEntry): string {
  if (entry.card) return membershipCardStatus(entry.card);
  const sub = entry.subscription!;
  if (sub.status === 'pending')
    return sub.payment_status === 'CAPTURED'
      ? 'AWAITING VERIFICATION'
      : 'AWAITING PAYMENT';
  return sub.status.toUpperCase();
}
export function passMatches(
  entry: PassEntry,
  filter: PassFilter,
  query: string,
) {
  const status = passStatus(entry);
  const inFilter =
    filter === 'All' ||
    (filter === 'Active' && status === 'ACTIVE') ||
    (filter === 'Upcoming' && status === 'SCHEDULED') ||
    (filter === 'Pending' && status.startsWith('AWAITING')) ||
    (filter === 'Past' && ['EXPIRED', 'CANCELLED'].includes(status));
  const text = [
    entry.card?.vendor_name,
    entry.card?.customer_name,
    entry.card?.plan_name,
    entry.card?.id,
    entry.card?.qr_value,
    entry.subscription?.library_name,
    entry.subscription?.plan_name,
    entry.id,
  ]
    .join(' ')
    .toLowerCase();
  return inFilter && text.includes(query.trim().toLowerCase());
}
export function passDate(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString(
    'en-IN',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' },
  );
}
export function subscriptionLastDay(value: string) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
export function slotLabel(start?: string | null, hours?: number | null) {
  if (!start) return 'See your booking for access hours';
  const label = start.slice(0, 5);
  if (!hours) return `Daily from ${label}`;
  const [h, m] = label.split(':').map(Number);
  const total = Math.round(h * 60 + m + hours * 60);
  const end = `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(
    total % 60,
  ).padStart(2, '0')}`;
  return `${label} – ${end}${total >= 1440 ? ' (+1 day)' : ''}`;
}
