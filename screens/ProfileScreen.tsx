import Text from '../components/BrandText';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { useAppAlert } from '../context/DialogContext';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Icon from '../components/AppIcon';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { usePush } from '../context/PushContext';
import type { ThemeColors } from '../constants/colors';

const MENU_ITEMS = [
  { icon: 'book-outline', label: 'My Bookings', route: 'Bookings' },
  {
    icon: 'diamond-outline',
    label: 'My Subscriptions',
    route: 'MySubscriptions',
  },
  { icon: 'heart-outline', label: 'Wishlist', route: 'Wishlist' },
  {
    icon: 'help-circle-outline',
    label: 'Help & Support',
    route: 'HelpSupport',
  },
] as const;

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { profile, session } = useAuth();
  const { mode, colors, toggleTheme } = useTheme();
  const styles = useStyles(createStyles);
  const Alert = useAppAlert();
  const push = usePush();

  const name =
    profile?.full_name || session?.user.email?.split('@')[0] || 'Reader';
  const email = session?.user.email ?? '';
  const avatarInitial = name.charAt(0).toUpperCase();

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await push.disconnect();
          } catch {
            Alert.alert(
              'Could not log out',
              'Could not disconnect push notifications. Please try again.',
            );
            return;
          }
          const result = await supabase.auth.signOut();
          if (result.error)
            Alert.alert('Could not log out', 'Please try again.');
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>YOUR PERSONAL CORNER</Text>
        <Text style={styles.title}>Account</Text>
        <Text style={styles.pageSubtitle}>
          A little more you. All in one place.
        </Text>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarInitial}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.memberLabel}>VRIDDHORA MEMBER</Text>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>

        <ProfileCompletionNotice showComplete />

        <View style={styles.menuCard}>
          <View style={styles.menuItem}>
            <Icon
              name="moon-outline"
              size={19}
              color={colors.primaryText}
              style={styles.menuIcon}
            />
            <Text style={styles.menuText}>Dark Mode</Text>
            <Switch
              value={mode === 'dark'}
              onValueChange={toggleTheme}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.onPrimary}
            />
          </View>

          <View style={styles.divider} />

          {MENU_ITEMS.map((item, index) => (
            <React.Fragment key={item.label}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.7}
                onPress={() => {
                  if (item.route === 'MySubscriptions')
                    navigation.navigate('Membership');
                  else navigation.navigate(item.route);
                }}
              >
                <Icon
                  name={item.icon}
                  size={19}
                  color={colors.primaryText}
                  style={styles.menuIcon}
                />
                <Text style={styles.menuText}>{item.label}</Text>
                <Icon
                  name="chevron-forward"
                  size={20}
                  color={colors.placeholder}
                />
              </TouchableOpacity>
              {index < MENU_ITEMS.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.7}
          onPress={handleLogout}
        >
          <Icon
            name="log-out-outline"
            size={17}
            color={colors.danger}
            style={styles.logoutIcon}
          />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>ZEROTHAM · Version 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    eyebrow: {
      color: colors.primaryText,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.8,
      marginTop: 16,
    },
    pageSubtitle: {
      color: colors.subText,
      fontSize: 14,
      lineHeight: 21,
      marginTop: 8,
    },
    memberLabel: {
      color: colors.primaryText,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.3,
      marginBottom: 6,
    },
    container: { flex: 1, backgroundColor: colors.background },
    content: { flex: 1 },
    contentContainer: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 32,
    },
    title: {
      marginTop: 8,
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '700',
      color: colors.text,
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 24,
      padding: 22,
      borderRadius: 11,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatar: {
      width: 64,
      height: 64,
      borderRadius: 23,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: { fontSize: 22, fontWeight: '700', color: colors.onPrimary },
    profileInfo: { flex: 1, marginLeft: 14 },
    name: { fontSize: 18, fontWeight: '700', color: colors.text },
    email: { marginTop: 4, fontSize: 13, color: colors.subText },
    menuCard: {
      marginTop: 20,
      paddingHorizontal: 16,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    menuItem: { minHeight: 68, flexDirection: 'row', alignItems: 'center' },
    menuIcon: { width: 32, textAlign: 'center' },
    menuText: {
      flex: 1,
      marginLeft: 10,
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    divider: { height: 1, backgroundColor: colors.surfaceAlt },
    logoutButton: {
      height: 50,
      marginTop: 20,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.dangerLight,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    logoutIcon: { marginRight: 8 },
    logoutText: { fontSize: 15, fontWeight: '700', color: colors.danger },
    version: {
      marginTop: 20,
      fontSize: 12,
      color: colors.placeholder,
      textAlign: 'center',
    },
  });
