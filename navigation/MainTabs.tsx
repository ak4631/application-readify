import { Fonts } from '../constants/typography';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import ExploreScreen from '../screens/ExploreScreen';
import HomeScreen from '../screens/HomeScreen';
import MySubscriptionsScreen from '../screens/MySubscriptionsScreen';
import BookingsHubScreen from '../screens/BookingsHubScreen';
import ProfileScreen from '../screens/ProfileScreen';
import type { MainTabParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
type IconProps = { color: string; size: number };
function ExploreIcon(props: IconProps) {
  return <Icon name="search-outline" {...props} />;
}
function BookingsIcon(props: IconProps) {
  return <Icon name="calendar-outline" {...props} />;
}
function AccountIcon(props: IconProps) {
  return <Icon name="person-outline" {...props} />;
}
const tabIcons = {
  Home: (props: IconProps) => <Icon name="home-outline" {...props} />,
  Explore: ExploreIcon,
  Membership: (props: IconProps) => <Icon name="diamond-outline" {...props} />,
  Bookings: BookingsIcon,
  Profile: AccountIcon,
};
export default function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);
  return (
    <Tab.Navigator
      backBehavior="history"
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: 'fade',
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.subText,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          elevation: 8,
          height: 60 + bottomPadding,
          paddingTop: 8,
          paddingBottom: bottomPadding,
        },
        tabBarLabelStyle: { fontSize: 11, fontFamily: Fonts.body[600] },
        tabBarHideOnKeyboard: true,
        tabBarIconStyle: { width: 48, height: 32 },
        tabBarIcon: ({ color, size, focused }) => {
          const TabIcon = tabIcons[route.name];
          return (
            <View
              // Refresh the native icon drawing when switching the app palette.
              key={colors.background}
              style={[
                styles.tabIcon,
                {
                  backgroundColor: focused
                    ? colors.primaryLight
                    : 'transparent',
                  borderColor: focused ? colors.primary : 'transparent',
                  borderWidth: 1,
                },
              ]}
            >
              <TabIcon color={color} size={Math.min(size, 22)} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'Home' }}
      />
      <Tab.Screen name="Explore" component={ExploreScreen} />
      <Tab.Screen
        name="Bookings"
        component={BookingsHubScreen}
        options={{ title: 'Bookings' }}
      />
      <Tab.Screen
        name="Membership"
        component={MySubscriptionsScreen}
        options={{ title: 'Membership' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabIcon: {
    width: 46,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
