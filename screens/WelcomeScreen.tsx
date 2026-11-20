import BrandMark from '../components/BrandMark';
import Text from '../components/BrandText';
import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useStyles } from '../hooks/useStyles';
import type { ThemeColors } from '../constants/colors';

export default function WelcomeScreen({
  onContinue,
}: {
  onContinue: () => void;
}) {
  const navigation = useNavigation<any>();
  const styles = useStyles(createStyles);

  const handleContinue = () => {
    onContinue();
    navigation.replace('Login');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <BrandMark full style={styles.logo} />

        <Text style={styles.title}>Welcome to ZEROTHAM</Text>

        <Text style={styles.subtitle}>
          Find spaces to study, work and train. Choose a plan and manage your
          access in one place.
        </Text>

        <TouchableOpacity
          style={styles.continueButton}
          activeOpacity={0.85}
          onPress={handleContinue}
        >
          <Text style={styles.continueButtonText}>Continue to ZEROTHAM</Text>
        </TouchableOpacity>

        <Text style={styles.footerText}>A Better Way to Grow.</Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 24,
    },
    logo: {
      width: 280,
      height: 200,
      marginBottom: 32,
    },
    title: {
      fontSize: 30,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    subtitle: {
      marginTop: 16,
      fontSize: 17,
      lineHeight: 28,
      color: colors.subText,
      textAlign: 'center',
    },
    continueButton: {
      width: '100%',
      backgroundColor: colors.primary,
      borderRadius: 8,
      paddingVertical: 16,
      marginTop: 40,
      alignItems: 'center',
    },
    continueButtonText: {
      color: colors.onPrimary,
      fontSize: 17,
      fontWeight: '700',
    },
    footerText: {
      marginTop: 28,
      fontSize: 13,
      color: colors.placeholder,
      textAlign: 'center',
    },
  });
