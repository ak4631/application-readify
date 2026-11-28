import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import MembershipPassDetails from '../components/MembershipPassDetails';
import type { MembershipCard } from '../lib/membershipCards';
jest.mock('../lib/checkout', () => ({ customerRequest: jest.fn() }));
const card = {
  id: 'MEMBER-123',
  target_id: 'purchase',
  vendor_name: 'North Library',
  customer_name: 'Example Customer',
  card_title: 'Library Membership Card',
  plan_name: 'Monthly',
  qr_value: 'ORIGINAL-BOOKING-CODE',
  photo_url: 'https://example.test/photo',
  status: 'ACTIVE',
  valid_from: '2030-01-01',
  valid_until: '2030-01-31',
  slot_start: '08:00:00',
  slot_hours: 6,
  verified_by: 'Staff Example',
  verified_at: '2026-11-22T04:30:00Z',
  activated_at: '2026-11-22T04:35:00Z',
  time_zone: 'Asia/Kolkata',
} as MembershipCard;
const props = { onClose: jest.fn(), onCancel: jest.fn(), onExtend: jest.fn() };
const text = (screen: Renderer.ReactTestRenderer) =>
  screen.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
const qr = (screen: Renderer.ReactTestRenderer) =>
  screen.root.findAll(node => node.type === ('QRCode' as any));
test('keeps verification details collapsed and enlarges the original QR on demand', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(
      <MembershipPassDetails {...props} entry={{ id: 'purchase', card }} />,
    );
  });
  expect(text(screen)).not.toContain('Staff Example');
  expect(qr(screen)).toHaveLength(1);
  expect(qr(screen)[0].props.value).toBe('ORIGINAL-BOOKING-CODE');
  await act(async () => {
    screen.root
      .findAllByType(TouchableOpacity)
      .find(node => node.props.accessibilityState?.expanded === false)!
      .props.onPress();
  });
  expect(text(screen)).toContain('Staff Example');
  await act(async () => {
    screen.root
      .findAllByType(TouchableOpacity)
      .find(node => node.props.accessibilityLabel === 'Maximize pass QR code')!
      .props.onPress();
  });
  expect(qr(screen)).toHaveLength(1);
  expect(qr(screen)[0].props.value).toBe('ORIGINAL-BOOKING-CODE');
  expect(text(screen)).toContain('Back to pass');
  await act(async () => screen.unmount());
});
test.each(['EXPIRED', 'CANCELLED'])(
  'hides QR and admission actions for a %s card',
  async status => {
    let screen!: Renderer.ReactTestRenderer;
    await act(async () => {
      screen = Renderer.create(
        <MembershipPassDetails
          {...props}
          entry={{ id: 'purchase', card: { ...card, status } }}
        />,
      );
    });
    expect(qr(screen)).toHaveLength(0);
    expect(text(screen)).toContain('Entry QR is unavailable.');
    expect(text(screen)).not.toContain('Live entry window verified');
    await act(async () => screen.unmount());
  },
);
