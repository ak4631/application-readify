const mockRequest = jest.fn();
jest.mock('../lib/checkout', () => ({
  customerRequest: (...args: unknown[]) => mockRequest(...args),
  cancelPurchase: jest.fn(),
}));
import { fetchBookings } from '../lib/bookings';
import {
  fetchSubscriptions,
  fetchActiveSubscription,
} from '../lib/subscriptions';
beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue([]);
});
test('fetches one bounded booking page with joined payment metadata', async () => {
  const rows = [{ id: 'booking', payment_status: 'CAPTURED' }];
  mockRequest.mockResolvedValueOnce(rows);
  expect(await fetchBookings('customer', 2)).toEqual(rows);
  expect(mockRequest).toHaveBeenCalledWith(
    'history?kind=bookings&limit=50&offset=50',
    'GET',
  );
});
test('fetches one subscription page and converts the amount at the boundary', async () => {
  mockRequest.mockResolvedValueOnce([{ id: 'sub', total_amount: '1000.50' }]);
  expect((await fetchSubscriptions())[0].total_amount).toBe(1000.5);
  expect(mockRequest).toHaveBeenCalledWith(
    'history?kind=subscriptions&limit=50&offset=0',
    'GET',
  );
});
test('finds an active subscription using a server filter instead of fetching all history', async () => {
  await fetchActiveSubscription('vendor/a');
  expect(mockRequest).toHaveBeenCalledWith(
    'history?kind=subscriptions&vendorId=vendor%2Fa&status=active&limit=1',
    'GET',
  );
});

test('sends the booking tab to the server before paginating history', async () => {
  await fetchBookings('customer', 2, 'Upcoming');
  expect(mockRequest).toHaveBeenCalledWith(
    'history?kind=bookings&limit=50&offset=50&bucket=upcoming',
    'GET',
  );
});
