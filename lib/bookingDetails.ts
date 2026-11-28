import { customerRequest } from './checkout';

export const educationOptions = [
  'Class 10 or below',
  'Class 11–12',
  'Graduation',
  'Postgraduation',
  'Working Professional',
  'Other',
];
export const purposeOptions = [
  'Studying',
  'Reading',
  'Exam Preparation',
  'Remote Work',
  'Other',
];
export type BookingDetailsInput = {
  fullName: string;
  phone: string;
  education: string;
  purpose: string;
  requirements: string;
};
export type BookingDetails = BookingDetailsInput & {
  phoneVerified: boolean;
  verificationMethod: 'static' | 'sms' | null;
  complete: boolean;
  testMode: boolean;
};
export const fetchBookingDetails = () =>
  customerRequest<BookingDetails>('booking-details', 'GET');
export const saveBookingDetails = (details: BookingDetailsInput) =>
  customerRequest<BookingDetails>('booking-details', 'PUT', details);
export const requestBookingOtp = (phone: string) =>
  customerRequest<{
    challengeId: string;
    expiresAt: string;
    testMode: boolean;
  }>('booking-details', 'POST', { action: 'request', phone });
export const verifyBookingOtp = (
  phone: string,
  challengeId: string,
  code: string,
) =>
  customerRequest<{ verified: boolean }>('booking-details', 'POST', {
    action: 'verify',
    phone,
    challengeId,
    code,
  });
