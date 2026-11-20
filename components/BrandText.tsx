import React, { forwardRef } from 'react';
import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';
import { brandFont } from '../constants/typography';

// Explicit native font faces avoid synthetic weights on either platform.
// Native Text props, nested text and user font scaling remain available.
const BrandText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  function BrandedText({ style, ...props }, ref) {
    const flat = StyleSheet.flatten(style) ?? {};
    const heading =
      props.accessibilityRole === 'header' ||
      ((flat.fontSize ?? 0) >= 20 && Number(flat.fontWeight ?? 400) >= 600);
    return (
      <NativeText
        {...props}
        ref={ref}
        style={[
          style,
          {
            fontFamily: flat.fontFamily ?? brandFont(flat.fontWeight, heading),
          },
          styles.weight,
        ]}
      />
    );
  },
);
const styles = StyleSheet.create({ weight: { fontWeight: 'normal' } });
export default BrandText;
