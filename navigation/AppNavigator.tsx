import SplashScreen from '../components/SplashScreen';
import React, { useEffect, useState } from 'react';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import OnboardingScreen from '../screens/OnboardingScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import LoginScreen from '../screens/LoginScreen';
import SignUpScreen from '../screens/SignUpScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import OtpVerificationScreen from '../screens/OtpVerificationScreen';
import MapScreen from '../screens/MapScreen';
import LocationPermissionScreen from '../screens/LocationPermissionScreen';
import SubscribeScreen from '../screens/SubscribeScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import LibraryDetailsScreen from '../screens/LibraryDetailsScreen';
import BookingScreen from '../screens/BookingScreen';
import PaymentScreen from '../screens/PaymentScreen';
import CompleteProfileScreen from '../screens/CompleteProfileScreen';
import ExtensionScreen from '../screens/ExtensionScreen';
import BookingConfirmationScreen from '../screens/BookingConfirmationScreen';
import MainTabs from './MainTabs';
import WishlistScreen from '../screens/WishlistScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import CategoryListingScreen from '../screens/CategoryListingScreen';
import { navigationRef, flushPushNavigation } from './pushNavigation';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const HAS_ONBOARDED_KEY = 'readify:hasOnboarded';

export default function AppNavigator() {
  const { session, initializing } = useAuth();
  const { mode, colors } = useTheme();
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(HAS_ONBOARDED_KEY)
      .then(value => {
        setHasOnboarded(value === 'true');
      })
      .catch(() => setHasOnboarded(false));
  }, []);

  useEffect(() => {
    const timer = setTimeout(flushPushNavigation, 0);
    return () => clearTimeout(timer);
  }, [session]);

  if (initializing || hasOnboarded === null) {
    return <SplashScreen />;
  }

  const completeOnboarding = () => {
    AsyncStorage.setItem(HAS_ONBOARDED_KEY, 'true');
    setHasOnboarded(true);
  };

  const navigationTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.primary,
    },
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={flushPushNavigation}
      theme={navigationTheme}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        {session ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Map" component={MapScreen} />
            <Stack.Screen name="Wishlist" component={WishlistScreen} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
            <Stack.Screen
              name="CategoryListing"
              component={CategoryListingScreen}
            />
            <Stack.Screen
              name="LocationPermission"
              component={LocationPermissionScreen}
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen name="Subscribe" component={SubscribeScreen} />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
            />
            <Stack.Screen
              name="LibraryDetails"
              component={LibraryDetailsScreen}
            />
            <Stack.Screen name="Booking" component={BookingScreen} />
            <Stack.Screen name="Payment" component={PaymentScreen} />
            <Stack.Screen
              name="CompleteProfile"
              component={CompleteProfileScreen}
            />
            <Stack.Screen name="Extension" component={ExtensionScreen} />
            <Stack.Screen
              name="BookingConfirmation"
              component={BookingConfirmationScreen}
            />
          </>
        ) : !hasOnboarded ? (
          <>
            <Stack.Screen name="Onboarding">
              {props => (
                <OnboardingScreen {...props} onDone={completeOnboarding} />
              )}
            </Stack.Screen>
            <Stack.Screen name="Welcome">
              {props => (
                <WelcomeScreen {...props} onContinue={completeOnboarding} />
              )}
            </Stack.Screen>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
            <Stack.Screen
              name="OtpVerification"
              component={OtpVerificationScreen}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
            <Stack.Screen
              name="OtpVerification"
              component={OtpVerificationScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
