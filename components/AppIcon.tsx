import React from 'react';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { StyleSheet } from 'react-native';

type Props = React.ComponentProps<typeof Ionicons>;
// Icon fonts need their own line box; keep the full glyph clear of Android's baseline.
export default function AppIcon({ size = 24, style, ...props }: Props) {
  const lineHeight = Math.ceil(size * 1.25);
  return (
    <Ionicons
      {...props}
      size={size}
      allowFontScaling={false}
      style={[
        styles.glyph,
        { lineHeight, minWidth: size, height: lineHeight },
        style,
      ]}
    />
  );
}
const styles = StyleSheet.create({
  glyph: {
    includeFontPadding: false,
    textAlign: 'center',
    textAlignVertical: 'center',
    flexShrink: 0,
  },
});
