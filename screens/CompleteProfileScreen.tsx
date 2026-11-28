import React from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../navigation/types';
import BookingCustomerDetails from '../components/BookingCustomerDetails';

export default function CompleteProfileScreen() {
  const navigation =
    useNavigation<
      NativeStackNavigationProp<RootStackParamList, 'CompleteProfile'>
    >();
  const { params } =
    useRoute<RouteProp<RootStackParamList, 'CompleteProfile'>>();
  const leave = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main');
  };
  return (
    <BookingCustomerDetails
      onComplete={() => {
        if (params?.booking) navigation.replace('Payment', params.booking);
        else leave();
      }}
      onSkip={leave}
      continueLabel={params?.booking ? 'Continue to booking' : 'Save profile'}
      bookingPending={!!params?.booking}
      onboarding={!!params?.onboarding}
    />
  );
}
