import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Text from './BrandText';
import Icon from './AppIcon';
import { useTheme } from '../context/ThemeContext';
import {
  passDate,
  passStatus,
  subscriptionLastDay,
  type PassEntry,
} from '../lib/passes';

// Hallmark · pre-emit critique: P4 H4 E4 S5 R5 V4
export default function DigitalMembershipCard({
  entry,
  onPress,
}: {
  entry: PassEntry;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { card, subscription: sub } = entry;
  const status = passStatus(entry);
  const past = ['EXPIRED', 'CANCELLED'].includes(status);
  const name = card?.vendor_name ?? sub!.library_name;
  const until = card?.valid_until ?? subscriptionLastDay(sub!.end_date);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.primaryLight }]}>
          <Icon name="ticket-outline" size={22} color={colors.primaryText} />
        </View>
        <Text style={[styles.eyebrow, { color: colors.subText }]}>
          {card?.card_title ?? 'SUBSCRIPTION'}
        </Text>
      </View>
      <Text
        style={[
          styles.status,
          { color: past ? colors.danger : colors.primaryText },
        ]}
      >
        {status.replaceAll('_', ' ')}
      </Text>
      <Text style={[styles.title, { color: colors.text }]}>{name}</Text>
      <Text style={[styles.plan, { color: colors.subText }]}>
        {card?.plan_name ?? sub!.plan_name}
      </Text>
      <View style={[styles.dates, { backgroundColor: colors.surfaceSubtle }]}>
        <Icon name="calendar-outline" size={16} color={colors.primaryText} />
        <Text style={[styles.dateText, { color: colors.text }]}>
          {passDate(card?.valid_from ?? sub!.start_date)} – {passDate(until)}
        </Text>
      </View>
      {!card && (
        <Text selectable style={[styles.reference, { color: colors.subText }]}>
          {`Booking ID: subscription:${sub!.id}`}
        </Text>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`View pass for ${name}`}
        onPress={onPress}
        style={[styles.button, { backgroundColor: colors.secondary }]}
      >
        <Text style={[styles.buttonText, { color: colors.background }]}>
          View pass
        </Text>
        <Icon name="arrow-forward" size={18} color={colors.background} />
      </TouchableOpacity>
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    padding: 18,
    borderWidth: 1,
    borderRadius: 18,
    gap: 10,
    marginBottom: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: { fontSize: 12, fontWeight: '700', flex: 1 },
  status: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  title: { fontSize: 20, lineHeight: 27, fontWeight: '700' },
  plan: { fontSize: 14, lineHeight: 21 },
  dates: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
  },
  dateText: { fontSize: 12, lineHeight: 18, flex: 1 },
  reference: { fontSize: 12, lineHeight: 18 },
  button: {
    minHeight: 48,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 2,
  },
  buttonText: { fontSize: 14, fontWeight: '700' },
});
