import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  fetchBookingDetails,
  type BookingDetails,
} from '../lib/bookingDetails';

// Refresh on screen focus; keep results scoped to the signed-in account.
export function useBookingProfile(userId?: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    userId: string;
    attempt: number;
    details?: BookingDetails;
    error?: string;
    loading: boolean;
  } | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      setResult({ userId, attempt, loading: true });
      fetchBookingDetails()
        .then(details => {
          if (active) setResult({ userId, attempt, details, loading: false });
        })
        .catch((error: Error) => {
          if (active)
            setResult({
              userId,
              attempt,
              error: error.message || 'Could not check your profile.',
              loading: false,
            });
        });
      return () => {
        active = false;
      };
    }, [userId, attempt]),
  );
  const current =
    result && result.userId === userId && result.attempt === attempt
      ? result
      : null;
  return {
    details: current?.details,
    error: current?.error,
    loading: !!userId && (!current || current.loading),
    refresh: () => setAttempt(value => value + 1),
  };
}
