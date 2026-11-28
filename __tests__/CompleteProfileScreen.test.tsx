import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import CompleteProfileScreen from '../screens/CompleteProfileScreen';
import BookingCustomerDetails from '../components/BookingCustomerDetails';
jest.mock('../components/BookingCustomerDetails', () => 'ProfileForm');
const mockNavigation = {
  replace: jest.fn(),
  goBack: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const booking = {
  kind: 'flex',
  libraryId: 'library',
  libraryName: 'Study Library',
  planId: 'day',
  planName: 'Day pass',
  selectedDate: '2030-01-01',
  startTime: '09:00',
  selectedTimeLabel: '09:00 – 13:00',
  days: 2,
  hours: 4,
};
let mockParams: { booking?: typeof booking; onboarding?: boolean } | undefined;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: mockParams }),
}));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
  mockNavigation.canGoBack.mockReturnValue(true);
});
test('resumes the exact selected booking automatically after profile completion', async () => {
  mockParams = { booking };
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<CompleteProfileScreen />);
  });
  const form = screen.root.findByType(BookingCustomerDetails);
  expect(form.props.bookingPending).toBe(true);
  await act(async () => form.props.onComplete());
  expect(mockNavigation.replace).toHaveBeenCalledWith('Payment', booking);
  await act(async () => screen.unmount());
});
test('allows onboarding to be skipped so customers can browse', async () => {
  mockParams = { onboarding: true };
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<CompleteProfileScreen />);
  });
  const form = screen.root.findByType(BookingCustomerDetails);
  expect(form.props.onboarding).toBe(true);
  await act(async () => form.props.onSkip());
  expect(mockNavigation.goBack).toHaveBeenCalled();
  expect(mockNavigation.replace).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
test('profile editing returns to the previous screen without starting a booking', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<CompleteProfileScreen />);
  });
  await act(async () =>
    screen.root.findByType(BookingCustomerDetails).props.onComplete(),
  );
  expect(mockNavigation.goBack).toHaveBeenCalled();
  expect(mockNavigation.replace).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});
