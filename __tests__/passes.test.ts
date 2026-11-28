import {
  mergePasses,
  passMatches,
  passStatus,
  slotLabel,
  subscriptionLastDay,
} from '../lib/passes';
import type { MembershipCard } from '../lib/membershipCards';
import type { Subscription } from '../lib/subscriptions';
jest.mock('../lib/checkout', () => ({ customerRequest: jest.fn() }));
const sub = {
  id: 'sub',
  library_name: 'North Library',
  plan_name: 'Monthly',
  status: 'pending',
  payment_status: 'CAPTURED',
  end_date: '2030-02-01',
} as Subscription;
const card = {
  id: 'member',
  target_id: 'sub',
  vendor_name: 'North Library',
  customer_name: 'Example Customer',
  qr_value: 'subscription:sub',
  status: 'ACTIVE',
  valid_from: '2030-01-01',
  valid_until: '2030-01-31',
  time_zone: 'Asia/Kolkata',
} as MembershipCard;
test('merges a verified card and its subscription into one pass while retaining management data', () => {
  const entries = mergePasses([card], [sub, { ...sub, id: 'pending' }]);
  expect(entries).toHaveLength(2);
  expect(entries[0]).toEqual({ id: 'sub', card, subscription: sub });
  expect(entries[1].subscription?.id).toBe('pending');
});
test('filters by live state and searches identity, venue or booking reference', () => {
  const entry = { id: 'sub', card, subscription: sub };
  expect(passMatches(entry, 'Upcoming', ' NORTH ')).toBe(true);
  expect(passMatches(entry, 'Active', 'North')).toBe(false);
  expect(passMatches(entry, 'All', 'subscription:sub')).toBe(true);
  expect(
    passMatches({ id: 'sub', subscription: sub }, 'Pending', 'monthly'),
  ).toBe(true);
  expect(passStatus({ id: 'sub', subscription: sub })).toBe(
    'AWAITING VERIFICATION',
  );
  expect(
    passMatches(
      { id: 'sub', card: { ...card, status: 'CANCELLED' } },
      'Past',
      '',
    ),
  ).toBe(true);
});
test('uses the last included day and handles overnight daily slots', () => {
  expect(subscriptionLastDay('2030-02-01T00:00:00Z')).toBe('2030-01-31');
  expect(slotLabel('08:00:00', 10)).toBe('08:00 – 18:00');
  expect(slotLabel('20:30:00', 6)).toBe('20:30 – 02:30 (+1 day)');
  expect(slotLabel(null, null)).toBe('See your booking for access hours');
});
