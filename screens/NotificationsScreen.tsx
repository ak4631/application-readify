import Text from '../components/BrandText';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForegroundPolling } from '../hooks/useForegroundPolling';
import Icon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import PushNotificationSettings from '../components/PushNotificationSettings';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import type { ThemeColors } from '../constants/colors';
import { supabase } from '../lib/supabase';
import {
  openNotificationDestination,
  type NotificationDestination,
} from '../navigation/pushNavigation';

type Notification = NotificationDestination & {
  image_url?: string | null;
  id: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};
export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const nextPage = useRef(1);
  const moreBusy = useRef(false);
  const [error, setError] = useState('');
  useForegroundPolling(async isCurrent => {
    const result = await supabase
      .from('customer_notifications')
      .select(
        'id,title,body,read_at,created_at,image_url,vendor_id,service_category,destination_url',
      )
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(30);
    if (!isCurrent()) return;
    if (result.error)
      setError('Could not load notifications. Reopen this screen to retry.');
    else {
      setNotifications(current =>
        [
          ...new Map(
            [...current, ...(result.data ?? [])].map(row => [row.id, row]),
          ).values(),
        ].sort(
          (a, b) =>
            b.created_at.localeCompare(a.created_at) ||
            b.id.localeCompare(a.id),
        ),
      );
      if (nextPage.current === 1) setHasMore((result.data?.length ?? 0) === 30);
      setError('');
    }
    setLoading(false);
  }, 30000);
  const loadMore = async () => {
    if (moreBusy.current) return;
    moreBusy.current = true;
    setLoadingMore(true);
    try {
      const result = await supabase
        .from('customer_notifications')
        .select(
          'id,title,body,read_at,created_at,image_url,vendor_id,service_category,destination_url',
        )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(30)
        .offset(nextPage.current * 30);
      if (result.error) throw result.error;
      nextPage.current += 1;
      setNotifications(current => [
        ...new Map(
          [...current, ...(result.data ?? [])].map(row => [row.id, row]),
        ).values(),
      ]);
      setHasMore((result.data?.length ?? 0) === 30);
    } catch {
      setError('Could not load older notifications. Please try again.');
    } finally {
      moreBusy.current = false;
      setLoadingMore(false);
    }
  };
  async function markRead(id: string) {
    const result = await supabase.rpc('mark_customer_notification_read', {
      p_id: id,
    });
    if (result.error) {
      setError('Could not mark this notification as read.');
      return;
    }
    setNotifications(rows =>
      rows.map(row =>
        row.id === id ? { ...row, read_at: new Date().toISOString() } : row,
      ),
    );
  }
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="Notifications" />
        <PushNotificationSettings />
        {loading && <ActivityIndicator color={colors.primaryText} />}
        {!!error && <Text style={{ color: colors.danger }}>{error}</Text>}
        {!loading && !notifications.length && !error && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Icon
                name="notifications-outline"
                size={32}
                color={colors.primaryText}
              />
            </View>
            <Text style={styles.emptyTitle}>A little quiet, for now</Text>
            <Text style={styles.description}>
              Your booking updates and promotional offers will appear here.
            </Text>
          </View>
        )}
        {notifications.map(item => (
          <TouchableOpacity
            key={item.id}
            onPress={async () => {
              await markRead(item.id);
              try {
                await openNotificationDestination(item);
              } catch {
                setError('Could not open this destination. Please try again.');
              }
            }}
            style={[styles.card, !!item.read_at && styles.read]}
          >
            <View style={styles.notificationHeading}>
              <View style={styles.notificationIcon}>
                <Icon
                  name="notifications-outline"
                  size={20}
                  color={colors.primaryText}
                />
              </View>
              <Text style={styles.title}>{item.title}</Text>
              {!item.read_at && <View style={styles.unreadDot} />}
            </View>
            {!!item.image_url && (
              <Image
                source={{ uri: item.image_url }}
                accessibilityLabel={item.title}
                style={styles.promotionImage}
                resizeMode="cover"
              />
            )}
            <Text style={styles.description}>{item.body}</Text>
            <View style={styles.timeWrap}>
              <Text style={styles.time}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
        {hasMore && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={loadMore}
            disabled={loadingMore}
          >
            <Text style={{ color: colors.primaryText }}>
              {loadingMore ? 'Loading…' : 'Load older notifications'}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    promotionImage: {
      width: '100%',
      height: 150,
      borderRadius: 11,
      marginTop: 12,
    },
    emptyCard: {
      paddingVertical: 44,
      paddingHorizontal: 24,
      alignItems: 'center',
      borderRadius: 11,
      backgroundColor: colors.surfaceSubtle,
    },
    emptyIcon: {
      width: 80,
      height: 80,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 28,
      backgroundColor: colors.primaryLight,
      marginBottom: 20,
    },
    emptyTitle: { color: colors.text, fontSize: 22, fontWeight: '700' },
    notificationHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    notificationIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    unreadDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, gap: 16 },
    card: {
      padding: 20,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
    },
    read: { backgroundColor: colors.surface },
    title: { color: colors.text, fontWeight: '700', fontSize: 15, flex: 1 },
    description: {
      color: colors.subText,
      marginTop: 12,
      lineHeight: 21,
      fontSize: 14,
    },
    timeWrap: { marginTop: 8 },
    time: { color: colors.subText, fontSize: 12 },
  });
