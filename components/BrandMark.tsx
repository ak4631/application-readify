import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export default function BrandMark({
  style,
  full = false,
}: {
  style?: StyleProp<ViewStyle>;
  full?: boolean;
}) {
  return (
    <View style={[styles.mark, full && styles.full, style]}>
      <Image
        source={
          full
            ? require('../assets/brand/zerotham-logo.png')
            : require('../assets/brand/zerotham-symbol.png')
        }
        accessibilityLabel={
          full ? 'ZEROTHAM. A Better Way to Grow.' : 'ZEROTHAM'
        }
        resizeMode="contain"
        style={[styles.artwork, full && styles.fullArtwork]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  mark: {
    width: 100,
    height: 100,
    padding: 12,
    backgroundColor: '#FFFDF8',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  full: { width: 300, height: 200, padding: 0 },
  // Absolute bounds avoid percentage-height measurement clipping on startup.
  artwork: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: undefined,
    height: undefined,
    margin: 12,
  },
  fullArtwork: { margin: 0 },
});
