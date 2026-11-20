import React from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import Text from './BrandText';
import { usePush } from '../context/PushContext';
import { useTheme } from '../context/ThemeContext';
export default function PushNotificationSettings() {
  const { status, token, retry } = usePush();
  const { colors } = useTheme();
  if (status === 'unsupported') return null;
  return (
    <View style={[styles.card, { borderColor: colors.border }]}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>
        Push notifications
      </Text>
      <Text style={{ color: colors.subText }}>
        {status === 'enabled'
          ? 'Enabled for this device.'
          : status === 'denied'
          ? 'Notifications are off. Enable them in Android settings.'
          : status === 'error'
          ? 'Could not register this device. Check your connection and try again.'
          : 'Setting up notifications…'}
      </Text>
      <View style={styles.actions}>
        {status !== 'enabled' && (
          <TouchableOpacity onPress={retry} style={styles.button}>
            <Text style={{ color: colors.text }}>Try again</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => {
            Linking.openSettings().catch(() => {});
          }}
          style={styles.button}
        >
          <Text style={{ color: colors.text }}>Android settings</Text>
        </TouchableOpacity>
      </View>
      {__DEV__ && token && (
        <>
          <Text style={{ color: colors.subText }}>
            Development only: use this FCM token for a Firebase Console test.
          </Text>
          <Text selectable style={{ color: colors.text }}>
            {token}
          </Text>
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 11, padding: 16, gap: 10 },
  actions: { flexDirection: 'row', gap: 16 },
  button: { minHeight: 44, justifyContent: 'center' },
});
