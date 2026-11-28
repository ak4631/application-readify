import { customerRequest } from './checkout';
export type MembershipCard = {
  id: string;
  vendor_id?: string;
  target_id: string;
  vendor_name: string;
  customer_name: string;
  card_title: string;
  plan_name: string;
  valid_from: string;
  valid_until: string;
  slot_start: string | null;
  slot_hours: number | null;
  qr_value: string;
  photo_url: string;
  status: string;
  verified_by: string;
  verified_at: string;
  activated_at: string;
  time_zone: string;
  payment_method: string;
};
export const fetchMembershipCards = (page = 1) =>
  customerRequest<MembershipCard[]>(
    `memberships?limit=50&offset=${(page - 1) * 50}`,
    'GET',
  );
export function membershipCardStatus(card: MembershipCard, now = new Date()) {
  if (card.status === 'CANCELLED' || card.status === 'EXPIRED')
    return card.status;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: card.time_zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (name: string) => parts.find(p => p.type === name)?.value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  if (today > card.valid_until) return 'EXPIRED';
  if (today < card.valid_from) return 'SCHEDULED';
  return card.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE';
}
