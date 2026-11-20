import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Text from './BrandText';
import BrandMark from './BrandMark';
import { useTheme } from '../context/ThemeContext';
import {
  membershipCardStatus,
  type MembershipCard,
} from '../lib/membershipCards';
export default function DigitalMembershipCard({
  card,
}: {
  card: MembershipCard;
}) {
  const { colors } = useTheme();
  const status = membershipCardStatus(card);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <BrandMark style={styles.mark} />
        <View style={styles.flex}>
          <Text style={[styles.bold, { color: colors.text }]}>ZEROTHAM</Text>
          <Text style={[styles.semibold, { color: colors.primaryText }]}>
            {card.card_title}
          </Text>
          <Text style={{ color: colors.text }}>{card.vendor_name}</Text>
        </View>
      </View>
      <Text
        accessibilityRole="text"
        style={[
          styles.bold,
          {
            color:
              status === 'EXPIRED' || status === 'CANCELLED'
                ? colors.danger
                : status === 'ACTIVE'
                ? colors.success
                : colors.subText,
          },
        ]}
      >
        {status}
      </Text>
      <View style={styles.header}>
        <Image
          source={{ uri: card.photo_url }}
          accessibilityLabel="Verified customer photo"
          style={styles.photo}
        />
        <View style={styles.copy}>
          <Text style={[styles.semibold, { color: colors.text }]}>
            {card.customer_name}
          </Text>
          <Text selectable style={[styles.small, { color: colors.subText }]}>
            Membership ID: {card.id}
          </Text>
          <Text style={{ color: colors.text }}>{card.plan_name}</Text>
        </View>
      </View>
      <Text style={{ color: colors.text }}>
        Valid: {card.valid_from} – {card.valid_until}
      </Text>
      {card.slot_start && (
        <Text style={{ color: colors.text }}>
          Daily from {card.slot_start.slice(0, 5)}
          {card.slot_hours ? ` · ${card.slot_hours} hours` : ''}
        </Text>
      )}
      <Text style={[styles.detail, { color: colors.subText }]}>
        Verified by {card.verified_by} ·{' '}
        {new Date(card.verified_at).toLocaleString('en-IN', {
          timeZone: card.time_zone,
        })}
      </Text>
      <Text style={[styles.detail, { color: colors.subText }]}>
        Activated:{' '}
        {new Date(card.activated_at).toLocaleString('en-IN', {
          timeZone: card.time_zone,
        })}{' '}
        ({card.time_zone})
      </Text>
      {['ACTIVE', 'SCHEDULED'].includes(status) && (
        <View style={styles.qr}>
          <QRCode value={card.qr_value} size={120} />
        </View>
      )}
      <Text selectable style={[styles.detail, { color: colors.subText }]}>
        Booking ID: {card.qr_value}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  mark: { width: 58, height: 58 },
  flex: { flex: 1 },
  copy: { flex: 1, gap: 5 },
  bold: { fontWeight: '800' },
  semibold: { fontWeight: '700' },
  small: { fontSize: 11 },
  detail: { fontSize: 12 },
  card: {
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 11,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: { width: 72, height: 84, borderRadius: 8 },
  qr: { backgroundColor: '#fff', padding: 12, alignSelf: 'flex-start' },
});
