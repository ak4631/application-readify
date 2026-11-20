import { Fonts } from '../constants/typography';
import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';
import Icon from './AppIcon';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../constants/colors';

type Props = TextInputProps & {
  icon: string;
};

export default function InputField({
  icon,
  secureTextEntry,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [isSecureVisible, setIsSecureVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const isPasswordField = !!secureTextEntry;

  return (
    <View style={[styles.container, focused && styles.focused]}>
      <Icon
        name={icon}
        size={19}
        color={colors.placeholder}
        style={styles.icon}
      />
      <TextInput
        style={[styles.input, style]}
        placeholderTextColor={colors.placeholder}
        secureTextEntry={isPasswordField && !isSecureVisible}
        {...rest}
        onFocus={event => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          onBlur?.(event);
        }}
      />
      {isPasswordField && (
        <TouchableOpacity
          onPress={() => setIsSecureVisible(current => !current)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon
            name={isSecureVisible ? 'eye-off-outline' : 'eye-outline'}
            size={19}
            color={colors.placeholder}
          />
        </TouchableOpacity>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      minHeight: 56,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: 6,
      paddingHorizontal: 16,
      marginBottom: 16,
      backgroundColor: colors.surfaceSubtle,
    },
    focused: {
      borderColor: colors.primary,
      borderWidth: 2,
      paddingHorizontal: 15,
    },
    icon: { marginRight: 10 },
    input: {
      flex: 1,
      fontFamily: Fonts.body[400],
      fontSize: 16,
      color: colors.text,
      paddingVertical: 0,
    },
  });
