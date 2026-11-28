import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import BookingCustomerDetails from '../components/BookingCustomerDetails';
import {
  fetchBookingDetails,
  saveBookingDetails,
  requestBookingOtp,
  verifyBookingOtp,
} from '../lib/bookingDetails';
jest.mock('../components/ScreenHeader', () => 'ScreenHeader');
jest.mock('../lib/bookingDetails', () => ({
  ...jest.requireActual('../lib/bookingDetails'),
  fetchBookingDetails: jest.fn(),
  saveBookingDetails: jest.fn(),
  requestBookingOtp: jest.fn(),
  verifyBookingOtp: jest.fn(),
}));
const details = {
  fullName: 'Asha Patel',
  phone: '+919876543210',
  education: 'Graduation',
  purpose: 'Exam Preparation',
  requirements: '',
  phoneVerified: false,
  complete: false,
  verificationMethod: null,
  testMode: true,
};
const button = (screen: Renderer.ReactTestRenderer, label: string) =>
  screen.root
    .findAllByType(TouchableOpacity)
    .find(node =>
      node.findAllByType(Text).some(text => text.props.children === label),
    )!;
beforeEach(() => {
  jest.clearAllMocks();
  (fetchBookingDetails as jest.Mock).mockResolvedValue(details);
  (saveBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    complete: true,
  });
  (requestBookingOtp as jest.Mock).mockResolvedValue({
    challengeId: 'challenge',
    expiresAt: new Date(Date.now() + 300000).toISOString(),
    testMode: true,
  });
  (verifyBookingOtp as jest.Mock).mockResolvedValue({ verified: true });
});
test('requires OTP before continuing, supports retry after a wrong code, and resets on phone edit', async () => {
  const complete = jest.fn();
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<BookingCustomerDetails onComplete={complete} />);
  });
  expect(button(screen, 'Save profile').props.disabled).toBe(true);
  await act(async () => {
    await button(screen, 'Get verification code').props.onPress();
  });
  expect(requestBookingOtp).toHaveBeenCalledWith(details.phone);
  const code = () =>
    screen.root
      .findAllByType(TextInput)
      .find(node => node.props.accessibilityLabel === 'Verification code')!;
  await act(async () => code().props.onChangeText('000000'));
  (verifyBookingOtp as jest.Mock).mockRejectedValueOnce(
    new Error('Incorrect code'),
  );
  await act(async () => {
    await button(screen, 'Verify code').props.onPress();
  });
  expect(button(screen, 'Save profile').props.disabled).toBe(true);
  await act(async () => code().props.onChangeText('123456'));
  await act(async () => {
    await button(screen, 'Verify code').props.onPress();
  });
  expect(verifyBookingOtp).toHaveBeenLastCalledWith(
    details.phone,
    'challenge',
    '123456',
  );
  expect(button(screen, 'Save profile').props.disabled).toBe(false);
  expect(complete).toHaveBeenCalledTimes(1);
  const phone = screen.root
    .findAllByType(TextInput)
    .find(
      node =>
        node.props.accessibilityLabel === 'Mobile number with country code *',
    )!;
  await act(async () => phone.props.onChangeText('+919999999999'));
  expect(button(screen, 'Save profile').props.disabled).toBe(true);
  await act(async () => screen.unmount());
});
test('prefills returning customers and continues without another code request', async () => {
  (fetchBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    phoneVerified: true,
    complete: true,
  });
  const complete = jest.fn();
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<BookingCustomerDetails onComplete={complete} />);
  });
  expect(button(screen, 'Save profile').props.disabled).toBe(false);
  await act(async () => {
    await button(screen, 'Save profile').props.onPress();
  });
  expect(complete).toHaveBeenCalled();
  expect(requestBookingOtp).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
test('does not request a code with missing required details', async () => {
  (fetchBookingDetails as jest.Mock).mockResolvedValue({
    ...details,
    purpose: '',
  });
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<BookingCustomerDetails onComplete={jest.fn()} />);
  });
  await act(async () => {
    await button(screen, 'Get verification code').props.onPress();
  });
  expect(requestBookingOtp).not.toHaveBeenCalled();
  expect(saveBookingDetails).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
