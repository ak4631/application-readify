import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import HomeScreen from '../screens/HomeScreen';
import { supabase } from '../lib/supabase';
import { fetchSavedLocation } from '../lib/location';
import { fetchNearbyVendors } from '../lib/discovery';
const mockNavigation = { navigate: jest.fn() };
let mockToken = 'token-one';
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useFocusEffect: (callback: () => void) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    session: {
      access_token: mockToken,
      user: { id: 'customer', email: 'reader@example.invalid' },
    },
    profile: { full_name: 'Reader' },
  }),
}));
jest.mock('../hooks/useServiceCatalog', () => ({
  useServiceCatalog: () => ({
    loading: false,
    error: false,
    enabled: (id: string) => id === 'library',
    retry: jest.fn(),
  }),
}));
jest.mock('../components/PromotionalBanners', () => 'Banners');
jest.mock('../components/ProfileCompletionNotice', () => 'ProfileReminder');
jest.mock('../lib/location', () => ({
  fetchSavedLocation: jest.fn(),
  locationLabel: () => 'Choose location',
}));
jest.mock('../lib/discovery', () => ({ fetchNearbyVendors: jest.fn() }));
const mockFrom = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  mockToken = 'token-one';
  (supabase as any).from = mockFrom;
  const query = {
    select: () => query,
    eq: () => query,
    gt: () => query,
    order: () => query,
    limit: async () => ({
      data: [
        {
          id: 'library',
          name: 'Ready Library',
          category: 'library',
          average_rating: 5,
          review_count: 1,
        },
      ],
      error: null,
    }),
  };
  mockFrom.mockReturnValue(query);
  (fetchSavedLocation as jest.Mock).mockResolvedValue(null);
  (fetchNearbyVendors as jest.Mock).mockResolvedValue([]);
});
test('renders public listings without waiting for location and skips disabled categories', async () => {
  let resolveLocation!: (value: null) => void;
  (fetchSavedLocation as jest.Mock).mockImplementation(
    () =>
      new Promise(resolve => {
        resolveLocation = resolve;
      }),
  );
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<HomeScreen />);
  });
  expect(mockFrom).toHaveBeenCalledTimes(1);
  expect(mockFrom).toHaveBeenCalledWith('published_listings');
  expect(
    screen.root
      .findAllByType(Text)
      .map(node => node.props.children)
      .flat()
      .join(' '),
  ).toContain('Ready Library');
  expect(fetchNearbyVendors).not.toHaveBeenCalled();
  await act(async () => resolveLocation(null));
  await act(async () => screen.unmount());
});
test('token refresh does not clear and reload the Home feed for the same customer', async () => {
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<HomeScreen />);
  });
  expect(mockFrom).toHaveBeenCalledTimes(1);
  mockToken = 'refreshed-token';
  await act(async () => screen.update(<HomeScreen />));
  expect(mockFrom).toHaveBeenCalledTimes(1);
  await act(async () => screen.unmount());
});
