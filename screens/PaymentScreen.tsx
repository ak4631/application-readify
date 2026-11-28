import Text from '../components/BrandText';
import { useAppAlert } from '../context/DialogContext';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import RazorpayCheckout, { type RazorpayError } from 'react-native-razorpay';
import Icon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import { useForegroundPolling } from '../hooks/useForegroundPolling';
import { invalidateReads } from '../lib/readCache';
import { fetchBookingDetails } from '../lib/bookingDetails';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import type { ThemeColors } from '../constants/colors';
import {
  fetchCheckoutStatus,
  fetchPaymentMethods,
  type PaymentMethods,
  newCheckoutKey,
  prepareCheckout,
  verifyPayment,
  type CheckoutOrder,
  type CheckoutStatus,
} from '../lib/checkout';
import { supabase } from '../lib/supabase';

// Razorpay's code for a sheet the customer closed themselves.
const PAYMENT_CANCELLED = 0;

export default function PaymentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const Alert = useAppAlert();
  const params = route.params;
  const [detailsReady, setDetailsReady] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileAttempt, setProfileAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setProfileError('');
    setDetailsReady(false);
    fetchBookingDetails()
      .then(details => {
        if (!active) return;
        if (details.complete) setDetailsReady(true);
        else navigation.replace('CompleteProfile', { booking: params });
      })
      .catch((error: Error) => {
        if (active)
          setProfileError(error.message || 'Could not check your profile.');
      });
    return () => {
      active = false;
    };
  }, [navigation, params, profileAttempt]);
  const [methods, setMethods] = useState<PaymentMethods | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<
    'ONLINE' | 'OFFLINE' | null
  >(null);
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(true);
  const [prepareError, setPrepareError] = useState('');
  const [prepareAttempt, setPrepareAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const key = useRef(newCheckoutKey());
  // State lags a render behind; checks right after payment read this instead.
  const orderRef = useRef<CheckoutOrder | null>(null);
  const finished = useRef(false);
  const checking = useRef(false);
  const pollFailures = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const check = useCallback(async () => {
    const target = order ?? orderRef.current;
    if (!target || finished.current || checking.current) return;
    checking.current = true;
    try {
      const current = await fetchCheckoutStatus(target.id);
      if (!mounted.current) return;
      pollFailures.current = 0;
      setStatus(current);
      if (
        ['CAPTURED', 'EXPIRED', 'CANCELLED', 'REFUNDED'].includes(
          current.status,
        )
      )
        invalidateReads();
      if (['EXPIRED', 'CANCELLED', 'REFUNDED'].includes(current.status))
        finished.current = true;
      if (current.status === 'CAPTURED') {
        finished.current = true;
        if (params.kind === 'subscription')
          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'Main',
                params: {
                  screen: 'Bookings',
                  params: { section: 'subscriptions' },
                },
              },
            ],
          });
        else
          navigation.replace('BookingConfirmation', {
            libraryName: params.libraryName,
            category: params.category,
            bookingCode: current.bookingCode,
            selectedDateLabel: new Date(current.startsAt).toLocaleDateString(
              'en-IN',
              { timeZone: current.timeZone },
            ),
            selectedTimeLabel: params.selectedTimeLabel,
            planName: params.planName,
            totalAmount: current.amountPaise / 100,
            seatNumber: current.seatNumber,
          });
      } else if (current.status === 'REFUNDED')
        setMessage(
          'Your payment has been refunded. You can choose another booking.',
        );
      else if (current.status === 'REFUND_PENDING')
        setMessage(
          'This reservation could not be confirmed. Your payment is being refunded. Check the latest status here.',
        );
      else if (['EXPIRED', 'CANCELLED'].includes(current.status))
        setMessage(
          'This reservation has expired or was cancelled. Return to availability to start a new checkout.',
        );
    } catch {
      pollFailures.current += 1;
      if (mounted.current)
        setMessage(
          'Could not verify payment yet. Check again before starting another payment.',
        );
    } finally {
      checking.current = false;
    }
  }, [order, params, navigation]);
  useForegroundPolling(
    async () => {
      await check();
      return Math.min(60_000, 5000 * 2 ** Math.min(pollFailures.current, 4));
    },
    5000,
    !!order &&
      !['CAPTURED', 'EXPIRED', 'CANCELLED', 'REFUNDED'].includes(
        status?.status ?? '',
      ),
  );
  useEffect(() => {
    let active = true;
    if (!detailsReady) return;
    fetchPaymentMethods()
      .then(value => {
        if (!active) return;
        setMethods(value);
        if (!value.onlineEnabled && value.offlineEnabled)
          setPaymentMethod('OFFLINE');
        else if (value.onlineEnabled && !value.offlineEnabled)
          setPaymentMethod('ONLINE');
        else setPreparing(false);
      })
      .catch((error: Error) => {
        if (active) {
          setPrepareError(error.message);
          setPreparing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [prepareAttempt, detailsReady]);
  // Prepare the server-priced reservation before enabling the payment action.
  useEffect(() => {
    if (!detailsReady || !paymentMethod) return;
    let active = true;
    setPreparing(true);
    setPrepareError('');
    prepareCheckout(
      params.kind === 'extension'
        ? {
            kind: 'extension',
            targetId: params.targetId,
            planId: params.planId,
            hours: params.hours,
          }
        : {
            kind: params.kind,
            vendorId: params.libraryId,
            planId: params.planId,
            date: params.selectedDate,
            startTime: params.startTime,
            days: params.days,
            hours: params.hours,
          },
      key.current,
      paymentMethod,
    )
      .then(prepared => {
        if (!active) return;
        if (orderRef.current?.id !== prepared.id) {
          finished.current = false;
          pollFailures.current = 0;
          setStatus(null);
        }
        orderRef.current = prepared;
        setOrder(prepared);
      })
      .catch((error: Error) => {
        if (active)
          setPrepareError(
            error.message ||
              'Could not prepare your booking. Please try again.',
          );
      })
      .finally(() => {
        if (active) setPreparing(false);
      });
    return () => {
      active = false;
    };
  }, [params, prepareAttempt, paymentMethod, detailsReady]);

  async function start() {
    if (!order || order.status !== 'CREATED' || busy || preparing) return;
    setBusy(true);
    setMessage('');
    try {
      if (order.paymentMethod === 'OFFLINE') {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'Main',
              params: {
                screen: 'Bookings',
                params: {
                  section:
                    params.kind === 'subscription' ? 'subscriptions' : 'passes',
                },
              },
            },
          ],
        });
        return;
      }
      if (order.razorpay) await payInApp(order);
      else await Linking.openURL(order.checkoutUrl);
    } catch (error: any) {
      Alert.alert('Checkout unavailable', error.message ?? 'Please try again.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function payInApp(prepared: CheckoutOrder) {
    const { data } = await supabase.auth.getSession();
    let result;
    try {
      result = await RazorpayCheckout.open({
        key: prepared.razorpay!.keyId,
        order_id: prepared.razorpay!.orderId,
        amount: prepared.amountPaise,
        currency: 'INR',
        name: 'ZEROTHAM',
        description: `${params.libraryName} - ${params.planName}`,
        prefill: { email: data.session?.user?.email ?? undefined },
        theme: { color: colors.primary },
      });
    } catch (error) {
      if (!mounted.current) return;
      const { code } = (error ?? {}) as Partial<RazorpayError>;
      setMessage(
        code === PAYMENT_CANCELLED
          ? 'Payment cancelled. Your reservation stays held for a few minutes; tap Pay to retry.'
          : 'Payment did not go through. If money was debited, it will be confirmed or refunded automatically. Check the status before paying again.',
      );
      check();
      return;
    }
    if (mounted.current) setMessage('Verifying your payment...');
    try {
      await verifyPayment(prepared, result);
    } catch {
      // Webhook confirmation and polling below still settle the order.
    }
    check();
  }
  const terminal =
    status &&
    ['EXPIRED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED'].includes(
      status.status,
    );
  const paymentDisabled =
    busy || preparing || !order || order.status !== 'CREATED' || !!terminal;
  const dateLabel = params.selectedDate
    ? new Date(`${params.selectedDate}T12:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';
  if (!detailsReady)
    return (
      <SafeAreaView style={styles.container}>
        <ScreenHeader title="Review & pay" />
        <View style={styles.content}>
          {profileError ? (
            <>
              <Text accessibilityRole="alert" style={{ color: colors.danger }}>
                {profileError}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.secondaryAction}
                onPress={() => setProfileAttempt(value => value + 1)}
              >
                <Text style={{ color: colors.text }}>Retry profile check</Text>
              </TouchableOpacity>
            </>
          ) : (
            <ActivityIndicator
              accessibilityLabel="Checking profile"
              color={colors.primaryText}
            />
          )}
        </View>
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Review & pay" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.progress}>
          <Text style={styles.progressDone}>1 Choose plan</Text>
          <Icon name="chevron-forward" size={16} color={colors.subText} />
          <Text style={styles.progressActive}>2 Review & pay</Text>
        </View>
        <Text style={styles.pageTitle}>One step from your next visit</Text>
        <Text style={styles.description}>
          Check your booking details before you pay.
        </Text>
        <View style={styles.bookingCard}>
          <View style={styles.cardHeading}>
            <View style={styles.venueIcon}>
              <Icon
                name="business-outline"
                size={24}
                color={colors.primaryText}
              />
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.title}>{params.libraryName}</Text>
              <Text style={styles.planName}>{params.planName}</Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.detailRow}>
            <Icon
              name="calendar-outline"
              size={19}
              color={colors.primaryText}
            />
            <Text style={styles.detailText}>
              {dateLabel}
              {params.days
                ? ` / ${params.days} day${params.days === 1 ? '' : 's'}`
                : ''}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Icon name="time-outline" size={19} color={colors.primaryText} />
            <Text style={styles.detailText}>{params.selectedTimeLabel}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy}
            style={styles.secondaryAction}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.link}>Edit booking</Text>
          </TouchableOpacity>
        </View>
        {methods && !paymentMethod && (
          <View style={styles.summary}>
            <Text style={styles.sectionTitle}>Choose payment method</Text>
            {methods.onlineEnabled && (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.secondaryAction}
                onPress={() => setPaymentMethod('ONLINE')}
              >
                <Text style={styles.link}>Pay online</Text>
              </TouchableOpacity>
            )}
            {methods.offlineEnabled && (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.secondaryAction}
                onPress={() => setPaymentMethod('OFFLINE')}
              >
                <Text style={styles.link}>Pay at Partner</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        {preparing && (
          <View style={styles.summary}>
            <ActivityIndicator color={colors.primaryText} />
            <Text style={styles.description}>
              Checking availability and final price...
            </Text>
          </View>
        )}
        {!!prepareError && (
          <View accessibilityRole="alert" style={styles.summary}>
            <Text style={styles.error}>{prepareError}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.secondaryAction}
              onPress={() => {
                setPaymentMethod(null);
                setPrepareAttempt(value => value + 1);
              }}
            >
              <Text style={styles.link}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}
        {order && (
          <View style={styles.summary}>
            <Text style={styles.sectionTitle}>Price details</Text>
            <View style={styles.priceRow}>
              <Text style={styles.description}>Booking amount</Text>
              <Text style={styles.amount}>
                ₹{((order.amountPaise - 600) / 100).toFixed(2)}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.description}>Booking fee</Text>
              <Text style={styles.amount}>₹6.00</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.priceRow}>
              <Text style={styles.sectionTitle}>Total to pay</Text>
              <Text style={styles.total}>
                ₹{(order.amountPaise / 100).toFixed(2)}
              </Text>
            </View>
            <Text style={styles.hint}>
              {order.paymentMethod === 'OFFLINE'
                ? `Payment pending. Pay and complete selfie verification at the partner location by ${new Date(
                    order.expiresAt!,
                  ).toLocaleString(
                    'en-IN',
                  )}. Your membership activates after confirmation.`
                : 'Your reservation is held temporarily while you pay.'}
            </Text>
          </View>
        )}
        <View style={styles.policyCard}>
          <Icon
            name="shield-checkmark-outline"
            size={22}
            color={colors.primaryText}
          />
          <View style={styles.cardCopy}>
            <Text style={styles.sectionTitle}>Book with confidence</Text>
            <Text style={styles.description}>
              {paymentMethod === 'OFFLINE'
                ? 'Payment is collected by the partner. Contact the partner about refunds after payment.'
                : 'Full refund if you cancel before your reserved start. No refund afterward.'}
            </Text>
          </View>
        </View>
        <View style={styles.detailRow}>
          <Icon name="qr-code-outline" size={20} color={colors.primaryText} />
          <Text style={styles.description}>
            After confirmation, your entry pass is ready in My bookings.
          </Text>
        </View>
        {!!message && (
          <View accessibilityRole="alert" style={styles.summary}>
            <Text style={styles.detailText}>{message}</Text>
          </View>
        )}
        {!!terminal && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.secondaryAction}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.link}>Back to availability</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.priceRow}>
          <Text style={styles.description}>Total payable</Text>
          <Text style={styles.footerTotal}>
            {order ? `₹${(order.amountPaise / 100).toFixed(2)}` : '--'}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={
            order
              ? order.paymentMethod === 'OFFLINE'
                ? 'View booking — pay at partner'
                : `Pay ₹${(order.amountPaise / 100).toFixed(2)}`
              : 'Preparing checkout'
          }
          disabled={paymentDisabled}
          onPress={start}
          style={[styles.button, paymentDisabled && styles.disabled]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <>
              <Icon
                name="lock-closed-outline"
                size={18}
                color={colors.onPrimary}
              />
              <Text style={styles.buttonText}>
                {order
                  ? order.paymentMethod === 'OFFLINE'
                    ? 'View booking — pay at partner'
                    : `Pay ₹${(order.amountPaise / 100).toFixed(2)}`
                  : preparing
                  ? 'Preparing checkout...'
                  : 'Payment unavailable'}
              </Text>
              <Icon name="arrow-forward" size={20} color={colors.onPrimary} />
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.secureNote}>
          {paymentMethod === 'OFFLINE'
            ? 'Pay directly at the location. No online payment required.'
            : 'Secure payment powered by Razorpay'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surfaceSubtle },
    content: { padding: 20, gap: 16, paddingBottom: 28 },
    progress: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    progressDone: { color: colors.subText, fontSize: 12 },
    progressActive: {
      color: colors.primaryText,
      fontWeight: '700',
      fontSize: 12,
    },
    pageTitle: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.text,
      lineHeight: 34,
    },
    bookingCard: {
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      gap: 14,
    },
    cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    venueIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardCopy: { flex: 1, gap: 6 },
    title: { fontSize: 20, fontWeight: '700', color: colors.text },
    planName: { color: colors.primaryText, fontWeight: '600', fontSize: 14 },
    divider: { height: 1, backgroundColor: colors.border },
    detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    detailText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 21,
      flexShrink: 1,
    },
    description: {
      color: colors.subText,
      fontSize: 14,
      lineHeight: 21,
      flexShrink: 1,
    },
    hint: { color: colors.subText, fontSize: 12, lineHeight: 18 },
    summary: {
      padding: 20,
      gap: 16,
      backgroundColor: colors.surface,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: { color: colors.text, fontWeight: '700', fontSize: 16 },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 16,
    },
    amount: { color: colors.text, fontSize: 15, fontWeight: '500' },
    total: { color: colors.primaryText, fontSize: 22, fontWeight: '700' },
    policyCard: {
      flexDirection: 'row',
      gap: 12,
      backgroundColor: colors.primaryLight,
      borderRadius: 11,
      padding: 16,
    },
    secondaryAction: { minHeight: 48, justifyContent: 'center' },
    link: { color: colors.primaryText, fontWeight: '600', fontSize: 14 },
    error: { color: colors.danger, fontSize: 14, lineHeight: 21 },
    footer: {
      backgroundColor: colors.surface,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 8,
      gap: 12,
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    footerTotal: { color: colors.text, fontSize: 22, fontWeight: '700' },
    button: {
      minHeight: 56,
      borderRadius: 8,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 12,
      padding: 16,
    },
    buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
    disabled: { opacity: 0.5 },
    secureNote: { color: colors.subText, fontSize: 11, textAlign: 'center' },
  });
