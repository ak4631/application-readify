import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Text from './BrandText';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import type { ThemeColors } from '../constants/colors';
import { useBookingProfile } from '../hooks/useBookingProfile';

export default function ProfileCompletionNotice({
  showComplete = false,
}: {
  showComplete?: boolean;
}) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { details, error, loading, refresh } = useBookingProfile(userId);
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  if (!userId || loading || (details?.complete && !showComplete)) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>
        {error
          ? 'Profile status unavailable'
          : details?.complete
          ? 'Profile complete'
          : 'Complete your profile to book'}
      </Text>
      <Text style={{ color: colors.subText }}>
        {error
          ? 'You can keep browsing. Retry to check your booking eligibility.'
          : details?.complete
          ? `${details.phone}${
              details.verificationMethod === 'static'
                ? ' · Test OTP check'
                : ' · Mobile verified'
            }`
          : 'Add your details and verify your mobile once. You can explore libraries in the meantime.'}
      </Text>
      {error && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={refresh}
          style={styles.action}
        >
          <Text style={{ color: colors.primaryText }}>Retry profile check</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => navigation.navigate('CompleteProfile')}
        style={styles.action}
      >
        <Text style={styles.link}>
          {details?.complete ? 'Edit profile' : 'Complete profile'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      margin: 16,
      padding: 16,
      gap: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    heading: { color: colors.text, fontWeight: '700' },
    action: { minHeight: 44, justifyContent: 'center' },
    link: { color: colors.primaryText, fontWeight: '600' },
  });
