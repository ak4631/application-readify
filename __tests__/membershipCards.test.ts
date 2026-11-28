import {
  membershipCardStatus,
  type MembershipCard,
} from '../lib/membershipCards';
jest.mock('../lib/checkout', () => ({ customerRequest: jest.fn() }));
const card = {
  status: 'ACTIVE',
  time_zone: 'Asia/Kolkata',
  valid_from: '2030-01-01',
  valid_until: '2030-01-31',
} as MembershipCard;
test('remains active throughout the final valid day and expires at location midnight', () => {
  expect(membershipCardStatus(card, new Date('2030-01-31T18:29:59Z'))).toBe(
    'ACTIVE',
  );
  expect(membershipCardStatus(card, new Date('2030-01-31T18:30:00Z'))).toBe(
    'EXPIRED',
  );
});
test('shows future memberships as scheduled and never reactivates cancelled cards', () => {
  expect(membershipCardStatus(card, new Date('2029-12-31T10:00:00Z'))).toBe(
    'SCHEDULED',
  );
  expect(
    membershipCardStatus(
      { ...card, status: 'CANCELLED' },
      new Date('2030-01-15'),
    ),
  ).toBe('CANCELLED');
});

test('never shows a scheduled QR for a server-expired card', () => {
  expect(
    membershipCardStatus(
      { ...card, status: 'EXPIRED' },
      new Date('2029-12-31T10:00:00Z'),
    ),
  ).toBe('EXPIRED');
});
