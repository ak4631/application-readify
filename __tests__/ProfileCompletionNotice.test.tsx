import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { fetchBookingDetails } from '../lib/bookingDetails';
const mockNavigation = { navigate: jest.fn() };
let mockUserId = 'customer';
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { id: mockUserId } } }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: (callback: () => void) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../lib/bookingDetails', () => ({ fetchBookingDetails: jest.fn() }));
const details = {
  fullName: 'Asha Patel',
  phone: '+919876543210',
  education: 'Graduation',
  purpose: 'Studying',
  requirements: '',
  phoneVerified: false,
  complete: false,
  verificationMethod: null,
  testMode: true,
};
const text = (screen: Renderer.ReactTestRenderer) =>
  screen.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join(' ');
beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = 'customer';
  const stored = new Map<string, string>();
  (AsyncStorage.getItem as jest.Mock).mockImplementation(
    async (key: string) => stored.get(key) ?? null,
  );
  (AsyncStorage.setItem as jest.Mock).mockImplementation(
    async (key: string, value: string) => {
      stored.set(key, value);
    },
  );
  (fetchBookingDetails as jest.Mock).mockResolvedValue(details);
});
test('shows a profile reminder without automatically navigating away from Home', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<ProfileCompletionNotice />);
  });
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  expect(text(screen)).toContain('Complete your profile to book');
  await act(async () =>
    screen.root.findByType(TouchableOpacity).props.onPress(),
  );
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CompleteProfile');
  await act(async () => screen.unmount());
});
test('shows completion and an edit action on Account without prompting again', async () => {
  (fetchBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    complete: true,
    phoneVerified: true,
    verificationMethod: 'static',
  });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<ProfileCompletionNotice showComplete />);
  });
  expect(text(screen)).toContain('Profile complete');
  expect(text(screen)).toContain('Test OTP check');
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  await act(async () =>
    screen.root.findByType(TouchableOpacity).props.onPress(),
  );
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CompleteProfile');
  await act(async () => screen.unmount());
});
test('does not show a completion reminder to eligible customers on Home', async () => {
  (fetchBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    complete: true,
    phoneVerified: true,
  });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<ProfileCompletionNotice />);
  });
  expect(screen.toJSON()).toBeNull();
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
test('ignores a stale result after changing accounts', async () => {
  let finish!: (value: typeof details) => void;
  (fetchBookingDetails as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<ProfileCompletionNotice showComplete />);
  });
  mockUserId = 'another-customer';
  (fetchBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    complete: true,
    phoneVerified: true,
    phone: '+919999999999',
  });
  await act(async () =>
    screen.update(<ProfileCompletionNotice showComplete />),
  );
  await act(async () => finish(details));
  expect(text(screen)).toContain('+919999999999');
  expect(text(screen)).not.toContain('Complete your profile to book');
  await act(async () => screen.unmount());
});

test('does not fetch profile data without a signed-in customer ID', async () => {
  mockUserId = '';
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<ProfileCompletionNotice />);
  });
  expect(screen.toJSON()).toBeNull();
  expect(fetchBookingDetails).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
