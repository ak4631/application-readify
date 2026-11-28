import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import MySubscriptionsScreen from '../screens/MySubscriptionsScreen';
const mockSubscription = {
  id: 'subscription-booking-123',
  vendor_id: 'vendor',
  library_name: 'Test Library',
  plan_id: 'monthly',
  plan_name: 'Monthly',
  start_date: '2030-01-01',
  end_date: '2030-02-01',
  total_amount: 1006,
  status: 'pending',
  payment_status: 'CREATED',
  payment_method: 'OFFLINE',
  payment_deadline: '2030-01-02T00:00:00Z',
  created_at: '2030-01-01',
};
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useFocusEffect: (callback: () => void) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../lib/subscriptions', () => ({
  fetchSubscriptions: jest.fn(async () => [mockSubscription]),
  cancelSubscription: jest.fn(),
}));
jest.mock('../lib/membershipCards', () => ({
  ...jest.requireActual('../lib/membershipCards'),
  fetchMembershipCards: jest.fn(async () => []),
}));
test('shows the subscription Booking ID before payment and reuses it in the existing QR', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<MySubscriptionsScreen embedded />);
  });
  const text = screen.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
  expect(text).toContain('Booking ID:');
  expect(text).toContain('subscription:subscription-booking-123');
  expect(
    screen.root.findAll(node => node.type === ('QRCode' as any)),
  ).toHaveLength(0);
  await act(async () => {
    screen.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'View pass for Test Library' &&
          typeof node.props.onPress === 'function',
      )[0]
      .props.onPress();
  });
  const qr = screen.root.findAll(
    node => node.props.value === 'subscription:subscription-booking-123',
  );
  expect(qr.length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
