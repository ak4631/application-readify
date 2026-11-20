const mockNavigate = jest.fn();
const mockMaybeSingle = jest.fn();
const mockEq = jest.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn(() => ({ eq: mockEq }));
const mockFrom = jest.fn((_table: string) => ({ select: mockSelect }));
jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    getRootState: () => ({ routeNames: ['Notifications'] }),
    navigate: (...args: unknown[]) => mockNavigate(...args),
  }),
}));
jest.mock('../lib/supabase', () => ({
  supabase: { from: (table: string) => mockFrom(table) },
}));
import { Linking } from 'react-native';
import {
  openNotificationDestination,
  openPushInbox,
} from '../navigation/pushNavigation';
beforeEach(() => {
  jest.clearAllMocks();
});
test('opens a currently published listing and a selected service', async () => {
  mockMaybeSingle.mockResolvedValue({
    data: { id: 'listing', name: 'Space', category: 'library' },
    error: null,
  });
  await openNotificationDestination({ vendor_id: 'listing' });
  expect(mockFrom).toHaveBeenCalledWith('published_listings');
  expect(mockNavigate).toHaveBeenCalledWith('LibraryDetails', {
    libraryId: 'listing',
    libraryName: 'Space',
    category: 'library',
  });
  await openNotificationDestination({ service_category: 'gym' });
  expect(mockNavigate).toHaveBeenCalledWith('CategoryListing', {
    categoryId: 'gym',
    categoryName: 'Gyms',
  });
});
test('rejects unavailable listings, unknown services and unsafe external links', async () => {
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(
    openNotificationDestination({ vendor_id: 'removed' }),
  ).rejects.toThrow(/no longer available/);
  await expect(
    openNotificationDestination({ service_category: 'unknown' }),
  ).rejects.toThrow(/no longer available/);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  for (const url of [
    'javascript:alert(1)',
    'http://example.test',
    'https://user:pass@example.test',
  ])
    await expect(
      openNotificationDestination({ destination_url: url }),
    ).rejects.toThrow();
  expect(open).not.toHaveBeenCalled();
  await openNotificationDestination({
    destination_url: 'https://example.test/offer',
  });
  expect(open).toHaveBeenCalledWith('https://example.test/offer');
  open.mockRestore();
});
test('resolves push taps through the signed-in customer inbox', async () => {
  mockMaybeSingle.mockResolvedValue({
    data: { service_category: 'library' },
    error: null,
  });
  openPushInbox('notification');
  await Promise.resolve();
  await Promise.resolve();
  expect(mockFrom).toHaveBeenCalledWith('customer_notifications');
  expect(mockEq).toHaveBeenCalledWith('id', 'notification');
  expect(mockNavigate).toHaveBeenCalledWith('CategoryListing', {
    categoryId: 'library',
    categoryName: 'Libraries',
  });
});
test('does not follow a notification that is not in the current customer inbox', async () => {
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  openPushInbox('other-customer-notice');
  await Promise.resolve();
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('Notifications');
});
