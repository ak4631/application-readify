import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Text from './BrandText';
import ScreenHeader from './ScreenHeader';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import type { ThemeColors } from '../constants/colors';
import {
  educationOptions,
  purposeOptions,
  fetchBookingDetails,
  saveBookingDetails,
  requestBookingOtp,
  verifyBookingOtp,
  type BookingDetailsInput,
} from '../lib/bookingDetails';
import { supabase } from '../lib/supabase';

export default function BookingCustomerDetails({
  onComplete,
  onSkip,
  continueLabel = 'Save profile',
  bookingPending = false,
  onboarding = false,
}: {
  onComplete: () => void;
  onSkip?: () => void;
  continueLabel?: string;
  bookingPending?: boolean;
  onboarding?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const [form, setForm] = useState<BookingDetailsInput>({
    fullName: '',
    phone: '+91',
    education: '',
    purpose: '',
    requirements: '',
  });
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [testMode, setTestMode] = useState(false);
  const [challenge, setChallenge] = useState<{
    challengeId: string;
    expiresAt: string;
  } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const phone = form.phone.replace(/[\s()-]/g, '');
  const verified = !!verifiedPhone && verifiedPhone === phone;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchBookingDetails()
      .then(async details => {
        let fullName = details.fullName;
        if (!fullName) {
          const { data } = await supabase.auth.getSession();
          fullName = data.session?.user?.user_metadata?.full_name ?? '';
        }
        if (!active) return;
        setForm({
          fullName,
          phone: details.phone || '+91',
          education: details.education,
          purpose: details.purpose,
          requirements: details.requirements,
        });
        setVerifiedPhone(details.phoneVerified ? details.phone : '');
        setTestMode(details.testMode);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);
  function update(field: keyof BookingDetailsInput, value: string) {
    setForm(current => ({ ...current, [field]: value }));
    setError('');
    if (field === 'phone') {
      setVerifiedPhone('');
      setChallenge(null);
      setCode('');
      setMessage('');
    }
  }
  function validate() {
    if (form.fullName.trim().length < 2)
      throw new Error('Enter your full name.');
    if (!/^\+[1-9]\d{7,14}$/.test(phone))
      throw new Error(
        'Enter a valid mobile number with country code, for example +919876543210.',
      );
    if (!form.education || !form.purpose)
      throw new Error(
        'Choose your education / occupation and primary purpose.',
      );
    if (
      (form.education === 'Other' || form.purpose === 'Other') &&
      form.requirements.trim().length < 2
    )
      throw new Error('Please describe your requirements when choosing Other.');
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      validate();
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  const cooldown = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const expired = challenge && new Date(challenge.expiresAt).getTime() <= now;
  const input = (
    field: keyof BookingDetailsInput,
    label: string,
    extra: object = {},
  ) => (
    <View style={styles.field} key={field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={form[field]}
        onChangeText={value => update(field, value)}
        editable={!busy}
        style={styles.input}
        placeholderTextColor={colors.subText}
        {...extra}
      />
    </View>
  );
  const choices = (
    field: 'education' | 'purpose',
    label: string,
    values: string[],
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {values.map(value => (
          <TouchableOpacity
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ selected: form[field] === value }}
            disabled={busy}
            onPress={() => update(field, value)}
            style={[styles.chip, form[field] === value && styles.selected]}
          >
            <Text style={styles.copy}>{value}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Complete your profile" onBack={onSkip} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.title}>
          Set up once. Book whenever you’re ready.
        </Text>
        <Text style={styles.copy}>
          Add your details and verify your mobile to complete your profile. We
          use these details to manage bookings and contact you about your
          visits. You won’t need to enter them for each booking.
        </Text>
        {bookingPending && (
          <Text style={styles.notice}>
            Complete your profile to continue. Your selected booking options are
            saved.
          </Text>
        )}
        {onboarding && onSkip && (
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy}
            onPress={onSkip}
            style={styles.skipAction}
          >
            <Text style={styles.copy}>
              Continue browsing — I’ll do this later
            </Text>
          </TouchableOpacity>
        )}
        {loading ? (
          <ActivityIndicator
            accessibilityLabel="Loading customer details"
            color={colors.primaryText}
          />
        ) : (
          <>
            {input('fullName', 'Full name *', {
              autoComplete: 'name',
              maxLength: 100,
            })}
            {input('phone', 'Mobile number with country code *', {
              keyboardType: 'phone-pad',
              autoComplete: 'tel',
              maxLength: 20,
            })}
            {choices('education', 'Education / occupation *', educationOptions)}
            {choices('purpose', 'Primary purpose *', purposeOptions)}
            {input(
              'requirements',
              form.education === 'Other' || form.purpose === 'Other'
                ? 'Tell us more *'
                : 'Exam name or additional requirements (optional)',
              { multiline: true, maxLength: 500 },
            )}
            {testMode && (
              <Text style={styles.notice}>
                Test verification is active. Use code 123456. No SMS will be
                sent.
              </Text>
            )}
            {verified ? (
              <Text style={styles.label}>
                {testMode ? 'Mobile checked in test mode' : 'Mobile verified'} ·{' '}
                {phone}
              </Text>
            ) : (
              <>
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={busy || cooldown > 0}
                  style={[
                    styles.button,
                    (busy || cooldown > 0) && styles.disabled,
                  ]}
                  onPress={() =>
                    run(async () => {
                      await saveBookingDetails({ ...form, phone });
                      const result = await requestBookingOtp(phone);
                      setChallenge(result);
                      setTestMode(result.testMode);
                      setCode('');
                      setNow(Date.now());
                      setResendAt(Date.now() + 60000);
                      setMessage(
                        result.testMode
                          ? 'Enter the test code 123456 below.'
                          : 'Enter the code sent to your mobile.',
                      );
                    })
                  }
                >
                  <Text style={styles.buttonText}>
                    {cooldown > 0
                      ? `Request again in ${cooldown}s`
                      : challenge
                      ? 'Request another code'
                      : 'Get verification code'}
                  </Text>
                </TouchableOpacity>
                {challenge && (
                  <>
                    <Text style={styles.copy}>
                      {expired
                        ? 'Code expired. Request another code.'
                        : 'Enter the 6-digit code. It expires in 5 minutes.'}
                    </Text>
                    <TextInput
                      accessibilityLabel="Verification code"
                      value={code}
                      onChangeText={value => setCode(value.replace(/\D/g, ''))}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      maxLength={6}
                      editable={!busy && !expired}
                      style={styles.input}
                      placeholder="6-digit code"
                      placeholderTextColor={colors.subText}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={busy || !!expired || code.length !== 6}
                      style={[
                        styles.button,
                        (busy || !!expired || code.length !== 6) &&
                          styles.disabled,
                      ]}
                      onPress={() =>
                        run(async () => {
                          // Save again: edits made after requesting must also be validated.
                          await saveBookingDetails({ ...form, phone });
                          await verifyBookingOtp(
                            phone,
                            challenge.challengeId,
                            code,
                          );
                          setVerifiedPhone(phone);
                          setChallenge(null);
                          setCode('');
                          const saved = await saveBookingDetails({
                            ...form,
                            phone,
                          });
                          if (!saved.complete)
                            throw new Error(
                              'Please finish your profile details.',
                            );
                          onComplete();
                        })
                      }
                    >
                      <Text style={styles.buttonText}>Verify code</Text>
                    </TouchableOpacity>
                  </>
                )}
              </>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy || !verified}
              style={[styles.button, (busy || !verified) && styles.disabled]}
              onPress={() =>
                run(async () => {
                  const details = await saveBookingDetails({ ...form, phone });
                  if (!details.complete) {
                    setVerifiedPhone('');
                    throw new Error(
                      'Please verify your mobile to complete your profile.',
                    );
                  }
                  onComplete();
                })
              }
            >
              <Text style={styles.buttonText}>{continueLabel}</Text>
            </TouchableOpacity>
          </>
        )}
        {busy && <ActivityIndicator color={colors.primaryText} />}
        {!!message && (
          <Text accessibilityLiveRegion="polite" style={styles.copy}>
            {message}
          </Text>
        )}
        {!!error && (
          <View accessibilityRole="alert">
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setRetry(value => value + 1)}
            >
              <Text style={styles.copy}>Reload saved details</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, gap: 20, paddingBottom: 40 },
    title: { fontSize: 24, fontWeight: '700', color: colors.text },
    copy: { color: colors.text, lineHeight: 21 },
    label: { fontWeight: '600', color: colors.text },
    field: { gap: 10 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 14,
      color: colors.text,
      backgroundColor: colors.surface,
      minHeight: 48,
    },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 12,
      minHeight: 48,
      justifyContent: 'center',
    },
    selected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    notice: {
      padding: 12,
      backgroundColor: colors.primaryLight,
      color: colors.text,
      borderRadius: 10,
      lineHeight: 21,
    },
    button: {
      backgroundColor: colors.primary,
      padding: 16,
      borderRadius: 12,
      minHeight: 48,
    },
    buttonText: {
      color: colors.onPrimary,
      textAlign: 'center',
      fontWeight: '700',
    },
    skipAction: { minHeight: 48, justifyContent: 'center' },
    disabled: { opacity: 0.5 },
    error: { color: colors.danger },
  });
