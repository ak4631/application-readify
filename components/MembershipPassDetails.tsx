import React, { useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import Text from './BrandText';
import BrandMark from './BrandMark';
import Icon from './AppIcon';
import { useTheme } from '../context/ThemeContext';
import {
  passDate,
  passStatus,
  slotLabel,
  subscriptionLastDay,
  type PassEntry,
} from '../lib/passes';

export default function MembershipPassDetails({
  entry,
  onClose,
  onCancel,
  onExtend,
  onVenue,
  busy = false,
}: {
  busy?: boolean;
  entry: PassEntry;
  onClose: () => void;
  onCancel: () => void;
  onExtend: () => void;
  onVenue?: () => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [qrOpen, setQrOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const { card, subscription: sub } = entry;
  const status = passStatus(entry);
  const past = ['EXPIRED', 'CANCELLED'].includes(status);
  const canShowQR = card
    ? ['ACTIVE', 'SCHEDULED'].includes(status)
    : ['active', 'pending'].includes(sub!.status);
  const qrValue = card?.qr_value ?? `subscription:${sub!.id}`;
  const name = card?.vendor_name ?? sub!.library_name;
  const zone = card?.time_zone;
  const slot = card?.slot_start ?? sub?.slot_start;
  const hours = card?.slot_hours ?? sub?.slot_hours;
  const manageable = sub && ['active', 'pending'].includes(sub.status) && !past;
  const stamp = (value: string) =>
    new Date(value).toLocaleString(
      'en-IN',
      zone ? { timeZone: zone } : undefined,
    );
  const panel = { backgroundColor: colors.surface, borderColor: colors.border };
  const ink = { color: colors.text };
  const muted = { color: colors.subText };
  const close = () => (qrOpen ? setQrOpen(false) : onClose());
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView
        style={[styles.screen, { backgroundColor: colors.background }]}
      >
        <View style={styles.topbar}>
          <TouchableOpacity
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={qrOpen ? 'Back to pass' : 'Back to passes'}
            style={styles.back}
          >
            <Icon name="arrow-back" size={23} color={colors.text} />
            <Text style={[styles.backText, ink]}>
              {qrOpen ? 'Back to pass' : 'Back to passes'}
            </Text>
          </TouchableOpacity>
          <BrandMark style={styles.brand} />
        </View>
        {qrOpen && canShowQR ? (
          <ScrollView contentContainerStyle={styles.largeQR}>
            <Text style={[styles.heading, ink]}>{name}</Text>
            <View style={styles.whiteQR}>
              <QRCode value={qrValue} size={Math.min(width - 64, 340)} />
            </View>
            <Text selectable style={[styles.reference, ink]}>
              Booking ID: {qrValue}
            </Text>
            <Text style={[styles.body, muted]}>
              Present this code at the venue. Entry is checked against your
              current booking and access hours.
            </Text>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={[styles.panel, panel]}>
              <View style={styles.row}>
                <View
                  style={[
                    styles.symbol,
                    { backgroundColor: colors.primaryLight },
                  ]}
                >
                  <Icon
                    name="leaf-outline"
                    size={22}
                    color={colors.primaryText}
                  />
                </View>
                <Text style={[styles.eyebrow, muted]}>ACCESS PASS</Text>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: past
                        ? colors.dangerLight
                        : colors.primaryLight,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.status,
                      { color: past ? colors.danger : colors.primaryText },
                    ]}
                  >
                    {status}
                  </Text>
                </View>
              </View>
              <Text style={[styles.heading, ink]}>
                {card?.card_title ?? 'Subscription pass'}
              </Text>
              <View style={styles.row}>
                <Icon
                  name="location-outline"
                  size={17}
                  color={colors.primaryText}
                />
                <Text style={[styles.venue, ink]}>{name}</Text>
              </View>
              <View
                style={[styles.identity, { borderTopColor: colors.border }]}
              >
                {card && (
                  <View
                    style={[
                      styles.photo,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    {card.photo_url && !photoFailed ? (
                      <Image
                        source={{ uri: card.photo_url }}
                        accessibilityLabel="Verified customer photo"
                        style={styles.photo}
                        onError={() => setPhotoFailed(true)}
                      />
                    ) : (
                      <Icon
                        name="person-outline"
                        size={28}
                        color={colors.subText}
                      />
                    )}
                  </View>
                )}
                <View style={styles.flex}>
                  <Text style={[styles.eyebrow, muted]}>
                    {card ? 'PASS HOLDER' : 'YOUR PLAN'}
                  </Text>
                  {card && (
                    <Text style={[styles.member, ink]}>
                      {card.customer_name}
                    </Text>
                  )}
                  <Text style={[styles.body, muted]}>
                    {card?.plan_name ?? sub!.plan_name}
                  </Text>
                  {card && (
                    <Text
                      selectable
                      style={[
                        styles.memberId,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          color: colors.text,
                        },
                      ]}
                    >
                      Membership ID: {card.id}
                    </Text>
                  )}
                </View>
              </View>
              <View
                style={[
                  styles.qrPanel,
                  { backgroundColor: colors.surfaceSubtle },
                ]}
              >
                {canShowQR ? (
                  <>
                    <TouchableOpacity
                      onPress={() => setQrOpen(true)}
                      accessibilityRole="button"
                      accessibilityLabel="Maximize pass QR code"
                      style={styles.qrButton}
                    >
                      <View style={styles.whiteQR}>
                        <QRCode
                          value={qrValue}
                          size={Math.min(180, width - 112)}
                        />
                      </View>
                      <View style={styles.row}>
                        <Icon
                          name="expand-outline"
                          size={15}
                          color={colors.primaryText}
                        />
                        <Text style={[styles.caption, ink]}>
                          Tap to maximize QR
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <Text style={[styles.caption, muted]}>
                      {card
                        ? 'Present at entry. Access is checked against your reserved hours.'
                        : 'Use this code for verification. Your pass is not active yet.'}
                    </Text>
                  </>
                ) : (
                  <>
                    <Icon
                      name="lock-closed-outline"
                      size={26}
                      color={colors.subText}
                    />
                    <Text style={[styles.body, muted]}>
                      This pass is {status.toLowerCase()}. Entry QR is
                      unavailable.
                    </Text>
                  </>
                )}
                <Text selectable style={[styles.reference, ink]}>
                  Booking ID: {qrValue}
                </Text>
              </View>
            </View>

            <View style={[styles.panel, panel]}>
              <View style={styles.row}>
                <Icon
                  name="calendar-outline"
                  size={21}
                  color={colors.primaryText}
                />
                <Text style={[styles.sectionTitle, ink]}>Access & seating</Text>
              </View>
              <View style={styles.tiles}>
                <View
                  style={[
                    styles.tile,
                    { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <Text style={[styles.eyebrow, muted]}>VALIDITY PERIOD</Text>
                  <Text style={[styles.body, ink]}>
                    {passDate(card?.valid_from ?? sub!.start_date)} –{' '}
                    {passDate(
                      card?.valid_until ?? subscriptionLastDay(sub!.end_date),
                    )}
                  </Text>
                </View>
                <View
                  style={[
                    styles.tile,
                    { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <Text style={[styles.eyebrow, muted]}>DAILY HOURS</Text>
                  <Text style={[styles.body, ink]}>
                    {slotLabel(slot, hours)}
                  </Text>
                  {!!hours && (
                    <Text style={[styles.caption, muted]}>
                      {hours} hours / day
                    </Text>
                  )}
                  {!!zone && (
                    <Text style={[styles.caption, muted]}>{zone}</Text>
                  )}
                </View>
              </View>
              {!!sub?.seat_number && (
                <View
                  style={[
                    styles.seat,
                    { backgroundColor: colors.primaryLight },
                  ]}
                >
                  <Icon
                    name="desktop-outline"
                    size={24}
                    color={colors.primaryText}
                  />
                  <View style={styles.flex}>
                    <Text style={[styles.eyebrow, muted]}>RESERVED SEAT</Text>
                    <Text style={[styles.body, ink]}>{sub.seat_number}</Text>
                  </View>
                </View>
              )}
              {status === 'SCHEDULED' && (
                <Text style={[styles.caption, muted]}>
                  Your access starts on {passDate(card!.valid_from)}.
                </Text>
              )}
            </View>

            {!!card && (
              <View style={[styles.panel, panel]}>
                <TouchableOpacity
                  onPress={() => setAuditOpen(!auditOpen)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: auditOpen }}
                  style={styles.auditToggle}
                >
                  <Icon
                    name="shield-checkmark-outline"
                    size={21}
                    color={colors.primaryText}
                  />
                  <Text style={[styles.sectionTitle, ink]}>
                    Verification details
                  </Text>
                  <Icon
                    name={auditOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.subText}
                  />
                </TouchableOpacity>
                {auditOpen && (
                  <>
                    <View style={styles.auditRow}>
                      <Text style={[styles.label, ink]}>
                        Verified by {card.verified_by}
                      </Text>
                      <Text style={[styles.caption, muted]}>
                        {stamp(card.verified_at)}
                      </Text>
                    </View>
                    <View style={styles.auditRow}>
                      <Text style={[styles.label, ink]}>Activated</Text>
                      <Text style={[styles.caption, muted]}>
                        {stamp(card.activated_at)}
                      </Text>
                    </View>
                    <Text style={[styles.caption, muted]}>
                      Time zone: {zone}
                    </Text>
                  </>
                )}
              </View>
            )}

            {(!!sub || !card) && (
              <View style={[styles.panel, panel]}>
                <View style={styles.row}>
                  <Icon
                    name="receipt-outline"
                    size={21}
                    color={colors.primaryText}
                  />
                  <Text style={[styles.sectionTitle, ink]}>
                    Payment & management
                  </Text>
                </View>
                {!!sub && (
                  <Text style={[styles.member, ink]}>
                    ₹{Number(sub.total_amount).toLocaleString('en-IN')}
                  </Text>
                )}
                <Text style={[styles.body, muted]}>
                  {(card?.payment_method ?? sub?.payment_method) === 'OFFLINE'
                    ? 'Pay at Partner'
                    : 'Online payment'}
                </Text>
                {sub?.status === 'pending' && (
                  <Text style={[styles.body, muted]}>
                    {sub.payment_status === 'CAPTURED'
                      ? 'Payment received. Complete identity verification and selfie upload at the venue to activate your pass.'
                      : sub.payment_method === 'OFFLINE'
                      ? `Pay at Partner${
                          sub.payment_deadline
                            ? ` by ${stamp(sub.payment_deadline)}`
                            : ''
                        }. Complete identity verification and selfie upload to activate.`
                      : 'Awaiting payment. Complete payment and verification to activate your pass.'}
                  </Text>
                )}
                {manageable && sub.status === 'active' && (
                  <TouchableOpacity
                    onPress={onExtend}
                    accessibilityRole="button"
                    style={[
                      styles.action,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <Text
                      style={[styles.actionText, { color: colors.background }]}
                    >
                      Extend today’s stay
                    </Text>
                  </TouchableOpacity>
                )}
                {manageable && (
                  <TouchableOpacity
                    onPress={onCancel}
                    disabled={busy}
                    accessibilityState={{ disabled: busy, busy }}
                    accessibilityRole="button"
                    style={[
                      styles.action,
                      styles.outlineAction,
                      { borderColor: colors.danger },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: colors.danger }]}>
                      Cancel subscription
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {!!onVenue && (
              <TouchableOpacity
                onPress={onVenue}
                accessibilityRole="button"
                style={[
                  styles.action,
                  { backgroundColor: colors.primaryLight },
                ]}
              >
                <Icon
                  name="location-outline"
                  size={19}
                  color={colors.primaryText}
                />
                <Text
                  style={[styles.actionText, { color: colors.primaryText }]}
                >
                  View venue
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  topbar: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  backText: { fontSize: 14, fontWeight: '600' },
  brand: { width: 44, height: 44 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  panel: { padding: 18, borderRadius: 18, borderWidth: 1, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 0, gap: 6 },
  symbol: {
    width: 32,
    height: 32,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    flexShrink: 1,
  },
  status: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  heading: { fontSize: 22, lineHeight: 29, fontWeight: '700' },
  venue: { fontSize: 13, lineHeight: 20, flexShrink: 1 },
  identity: {
    borderTopWidth: 1,
    paddingTop: 18,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  photo: {
    width: 66,
    height: 80,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  member: { fontSize: 21, lineHeight: 28, fontWeight: '700' },
  memberId: { fontSize: 11, lineHeight: 17, padding: 8, borderRadius: 7 },
  body: { fontSize: 14, lineHeight: 22 },
  caption: { fontSize: 12, lineHeight: 19 },
  reference: { fontSize: 12, lineHeight: 19, textAlign: 'center' },
  qrPanel: { borderRadius: 14, padding: 14, gap: 14, alignItems: 'center' },
  qrButton: { alignItems: 'center', gap: 10, minHeight: 48 },
  whiteQR: { padding: 12, backgroundColor: '#fff', borderRadius: 12 },
  sectionTitle: { fontSize: 17, lineHeight: 24, fontWeight: '700', flex: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { padding: 12, borderRadius: 11, gap: 6, flexGrow: 1, flexBasis: 130 },
  seat: {
    padding: 12,
    borderRadius: 11,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  auditToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  auditRow: { gap: 5 },
  label: { fontSize: 14, fontWeight: '600' },
  action: {
    minHeight: 48,
    padding: 12,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  outlineAction: { borderWidth: 1 },
  actionText: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  largeQR: { padding: 20, paddingTop: 48, gap: 24, alignItems: 'center' },
});
