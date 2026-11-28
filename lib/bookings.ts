import { cancelPurchase, customerRequest } from './checkout';

export type Booking = {
  kind?: 'visit' | 'flex';
  days?: number;
  payment_status?: string;
  payment_method?: string;
  payment_deadline?: string;
  verification_required?: boolean;
  vendor_id?: string;
  id: string;
  booking_code: string;
  booking_date: string;
  date_label: string;
  time_label: string;
  seat_label: string;
  // The seat the server assigned (library vendors only) -- shown so the
  // customer knows where to sit, never something they picked themselves.
  seat_number: string | null;
  total_amount: number;
  status:
    | 'upcoming'
    | 'completed'
    | 'cancelled'
    | 'pending'
    | 'confirmed'
    | 'expired';
  created_at: string;
  library_name: string;
};

// Fetch only a visible page, with payment metadata joined by the backend.
export async function fetchBookings(
  _userId: string,
  page = 1,
  bucket?: 'Upcoming' | 'Completed' | 'Cancelled',
): Promise<Booking[]> {
  return customerRequest<Booking[]>(
    `history?kind=bookings&limit=50&offset=${(page - 1) * 50}${
      bucket ? `&bucket=${bucket.toLowerCase()}` : ''
    }`,
    'GET',
  );
}

export async function cancelBooking(bookingId: string) {
  await cancelPurchase(bookingId);
}
