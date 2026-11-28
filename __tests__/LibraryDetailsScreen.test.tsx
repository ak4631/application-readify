import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';
import LibraryDetailsScreen from '../screens/LibraryDetailsScreen';
import { supabase } from '../lib/supabase';
import { fetchBookingDetails } from '../lib/bookingDetails';
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useRoute: () => ({
    params: {
      libraryId: 'birla',
      libraryName: 'Birla Library',
      category: 'library',
    },
  }),
  useFocusEffect: (callback: () => void) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../components/WishlistButton', () => 'Wishlist');
jest.mock('../hooks/useServiceCatalog', () => ({
  useServiceCatalog: () => ({
    loading: false,
    error: false,
    enabled: () => true,
    retry: jest.fn(),
  }),
}));
jest.mock('../lib/plans', () => ({ fetchPlans: jest.fn(async () => []) }));
jest.mock('../lib/reviews', () => ({
  fetchReviews: jest.fn(async () => []),
  submitReview: jest.fn(),
}));
jest.mock('../lib/bookingDetails', () => ({ fetchBookingDetails: jest.fn() }));
const query = jest.fn();
const listing = {
  id: 'birla',
  name: 'Birla Library',
  category: 'library',
  average_rating: '4.50',
  review_count: '1',
  description: 'A quiet reading space',
  image_url: null,
};
beforeEach(() => {
  jest.clearAllMocks();
  (supabase as any).from = jest.fn(() => ({
    select: () => ({ eq: () => ({ single: query }) }),
  }));
  query.mockResolvedValue({ data: listing, error: null });
});
const text = (screen: Renderer.ReactTestRenderer) =>
  screen.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .join('');
test('opens a listing with a decimal-string rating without crashing or checking OTP', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<LibraryDetailsScreen />);
  });
  expect(text(screen)).toContain('4.5 · 1 review');
  expect(text(screen)).not.toContain('1 reviews');
  expect(text(screen)).toContain('Choose a plan');
  expect(fetchBookingDetails).not.toHaveBeenCalled();
  await act(async () => screen.unmount());
});

test.each([3.5, '3.5', '0', null, 'not-a-number'])(
  'handles rating %p at the API boundary',
  async rating => {
    query.mockResolvedValue({
      data: { ...listing, average_rating: rating, review_count: 2 },
      error: null,
    });
    let screen!: Renderer.ReactTestRenderer;
    await act(async () => {
      screen = Renderer.create(<LibraryDetailsScreen />);
    });
    expect(text(screen)).toContain(
      rating == null || rating === 'not-a-number'
        ? 'New · 2 reviews'
        : `${Number(rating).toFixed(1)} · 2 reviews`,
    );
    await act(async () => screen.unmount());
  },
);

test('a failed listing request exits Checking and allows retry', async () => {
  query.mockRejectedValueOnce(new Error('network failure'));
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<LibraryDetailsScreen />);
  });
  expect(text(screen)).not.toContain('Checking...');
  expect(text(screen)).toContain('Could not load this listing');
  const retry = screen.root
    .findAllByType(TouchableOpacity)
    .find(node =>
      node
        .findAllByType(Text)
        .some(child => child.props.children === 'Try again'),
    )!;
  expect(retry.props.disabled).toBe(false);
  await act(async () => retry.props.onPress());
  expect(text(screen)).toContain('4.5 · 1 review');
  expect(text(screen)).toContain('Choose a plan');
  await act(async () => screen.unmount());
});
