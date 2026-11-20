import React from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, View } from 'react-native';
import BrandMark from './BrandMark';
import Text from './BrandText';
import { BrandColors } from '../constants/colors';

export default function SplashScreen() {
  return (
    <View
      style={styles.screen}
      accessibilityLabel="ZEROTHAM is loading"
      accessibilityState={{ busy: true }}
    >
      <StatusBar barStyle="dark-content" />
      <BrandMark full style={styles.logo} />
      <View style={styles.loading}>
        <ActivityIndicator color={BrandColors.forest} size="small" />
        <Text style={styles.caption}>Making room for your next step.</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.surface,
    padding: 24,
  },
  logo: { width: '100%', maxWidth: 320, aspectRatio: 1.5, height: undefined },
  loading: { marginTop: 32, gap: 16, alignItems: 'center' },
  caption: { fontSize: 14, color: BrandColors.muted, textAlign: 'center' },
});
