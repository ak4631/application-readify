import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Text from '../components/BrandText';
import { useForegroundPolling } from '../hooks/useForegroundPolling';
import { invalidateReads } from '../lib/readCache';
import Icon from '../components/AppIcon';
import DigitalMembershipCard from '../components/DigitalMembershipCard';
import MembershipPassDetails from '../components/MembershipPassDetails';
import { useAppAlert } from '../context/DialogContext';
import { useTheme } from '../context/ThemeContext';
import {
  fetchMembershipCards,
  type MembershipCard,
} from '../lib/membershipCards';
import {
  cancelSubscription,
  fetchSubscriptions,
  type Subscription,
} from '../lib/subscriptions';
import { mergePasses, passMatches, type PassFilter } from '../lib/passes';

export default function MySubscriptionsScreen({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const Alert = useAppAlert();
  const [cards, setCards] = useState<MembershipCard[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [cardError, setCardError] = useState('');
  const [loadError, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<PassFilter>('All');
  const [query, setQuery] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const [, tick] = useState(0);
  const [cardPage, setCardPage] = useState(1);
  const [hasMoreCards, setHasMoreCards] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const historyGeneration = useRef(0);
  const moreBusy = useRef(false);

  const loadPasses = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      const generation = ++historyGeneration.current;
      const [memberships, plans] = await Promise.allSettled([
        fetchMembershipCards(),
        fetchSubscriptions(),
      ]);
      if (generation !== historyGeneration.current || !isCurrent()) return;
      if (memberships.status === 'fulfilled') {
        setCards(memberships.value);
        setCardPage(1);
        setHasMoreCards(memberships.value.length === 50);
        setCardError('');
      } else
        setCardError('Could not refresh membership cards. Pull down to retry.');
      if (plans.status === 'fulfilled') {
        setSubscriptions(plans.value);
        setHistoryPage(1);
        setHasMore(plans.value.length === 50);
        setError('');
      } else setError('Could not load your subscriptions. Please try again.');
      setIsLoading(false);
    },
    [],
  );
  const loadMore = async () => {
    if (moreBusy.current) return;
    const generation = historyGeneration.current;
    moreBusy.current = true;
    setLoadingMore(true);
    try {
      const [rows, nextCards] = await Promise.all([
        hasMore ? fetchSubscriptions(historyPage + 1) : Promise.resolve([]),
        hasMoreCards ? fetchMembershipCards(cardPage + 1) : Promise.resolve([]),
      ]);
      if (generation !== historyGeneration.current) return;
      setSubscriptions(current => [
        ...new Map([...current, ...rows].map(row => [row.id, row])).values(),
      ]);
      if (hasMore) {
        setHistoryPage(value => value + 1);
        setHasMore(rows.length === 50);
      }
      if (hasMoreCards) {
        setCards(current => [
          ...new Map(
            [...current, ...nextCards].map(card => [card.id, card]),
          ).values(),
        ]);
        setCardPage(value => value + 1);
        setHasMoreCards(nextCards.length === 50);
      }
    } catch {
      setError('Could not load more subscriptions. Please try again.');
    } finally {
      moreBusy.current = false;
      setLoadingMore(false);
    }
  };
  useForegroundPolling(loadPasses, 300000);
  useForegroundPolling(() => {
    tick(value => value + 1);
  }, 30000);

  const entries = mergePasses(cards, subscriptions);
  const selected = entries.find(entry => entry.id === selectedId);
  const visible = entries.filter(entry => passMatches(entry, filter, query));
  const refresh = async () => {
    invalidateReads();
    setRefreshing(true);
    try {
      await loadPasses();
    } finally {
      setRefreshing(false);
    }
  };
  const cancel = () => {
    const sub = selected?.subscription;
    if (!sub || cancelPending) return;
    Alert.alert(
      'Cancel subscription',
      sub.payment_method === 'OFFLINE'
        ? 'Cancel this subscription? Contact the partner about any payment or refund.'
        : 'Full refund before the reserved start; no refund afterward.',
      [
        { text: 'Keep subscription', style: 'cancel' },
        {
          text: 'Cancel subscription',
          style: 'destructive',
          onPress: async () => {
            setCancelPending(true);
            try {
              await cancelSubscription(sub.id);
              await loadPasses();
              setSelectedId(null);
            } catch (error) {
              Alert.alert(
                'Could not cancel',
                error instanceof Error ? error.message : 'Please try again.',
              );
            } finally {
              setCancelPending(false);
            }
          },
        },
      ],
    );
  };
  const vendorId =
    selected?.card?.vendor_id ?? selected?.subscription?.vendor_id;
  return (
    <SafeAreaView
      edges={embedded ? [] : ['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <FlatList
        data={visible}
        keyExtractor={entry => entry.id}
        renderItem={({ item }) => (
          <DigitalMembershipCard
            entry={item}
            onPress={() => setSelectedId(item.id)}
          />
        )}
        contentContainerStyle={styles.content}
        refreshing={refreshing}
        onRefresh={refresh}
        initialNumToRender={6}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.eyebrow, { color: colors.primaryText }]}>
              ZEROTHAM · YOUR ACCESS
            </Text>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
            >
              {embedded ? 'Your passes' : 'My passes'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.subText }]}>
              Your spaces, your plans. Open a pass when you’re ready to visit.
            </Text>
            <View
              style={[
                styles.search,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon name="search-outline" size={19} color={colors.subText} />
              <TextInput
                accessibilityLabel="Search passes"
                placeholder="Search venue or plan"
                placeholderTextColor={colors.placeholder}
                value={query}
                onChangeText={setQuery}
                style={[styles.input, { color: colors.text }]}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}
            >
              {(
                ['All', 'Active', 'Upcoming', 'Pending', 'Past'] as PassFilter[]
              ).map(value => (
                <TouchableOpacity
                  key={value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: filter === value }}
                  onPress={() => setFilter(value)}
                  style={[
                    styles.filter,
                    {
                      backgroundColor:
                        filter === value ? colors.secondary : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      {
                        color:
                          filter === value ? colors.background : colors.text,
                      },
                    ]}
                  >
                    {value}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {!!(cardError || loadError) && (
              <View style={[styles.error, { backgroundColor: colors.surface }]}>
                {!!cardError && (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: colors.danger }}
                  >
                    {cardError}
                  </Text>
                )}
                {!!loadError && (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: colors.danger }}
                  >
                    {loadError}
                  </Text>
                )}
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    invalidateReads();
                    loadPasses();
                  }}
                  style={styles.retry}
                >
                  <Text style={{ color: colors.primaryText }}>Try again</Text>
                </TouchableOpacity>
              </View>
            )}
            {isLoading && (
              <ActivityIndicator
                color={colors.primaryText}
                style={styles.loader}
              />
            )}
          </View>
        }
        ListFooterComponent={
          (hasMore || hasMoreCards) && !isLoading ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={loadMore}
              disabled={loadingMore}
            >
              <Text style={{ color: colors.primaryText }}>
                {loadingMore ? 'Loading…' : 'Load more passes'}
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
        ListEmptyComponent={
          !isLoading && !cardError && !loadError ? (
            <View
              style={[
                styles.empty,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon
                name="ticket-outline"
                size={32}
                color={colors.primaryText}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {entries.length ? 'No matching passes' : 'No passes yet'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.subText }]}>
                {entries.length
                  ? 'Try another search or status.'
                  : 'Explore spaces to find your next plan.'}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  if (entries.length) {
                    setQuery('');
                    setFilter('All');
                  } else navigation.navigate('Home');
                }}
                style={[styles.action, { backgroundColor: colors.secondary }]}
              >
                <Text style={[styles.filterText, { color: colors.background }]}>
                  {entries.length ? 'Clear filters' : 'Explore spaces'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : undefined
        }
      />
      {!!selected && (
        <MembershipPassDetails
          key={selected.id}
          entry={selected}
          busy={cancelPending}
          onClose={() => setSelectedId(null)}
          onCancel={cancel}
          onExtend={() => {
            if (!selected.subscription) return;
            setSelectedId(null);
            navigation.navigate('Extension', {
              targetId: selected.subscription.id,
              vendorId: selected.subscription.vendor_id,
              libraryName: selected.subscription.library_name,
            });
          }}
          onVenue={
            vendorId
              ? () => {
                  setSelectedId(null);
                  navigation.navigate('LibraryDetails', {
                    libraryId: vendorId,
                    libraryName:
                      selected.card?.vendor_name ??
                      selected.subscription!.library_name,
                  });
                }
              : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 },
  header: { gap: 12, marginBottom: 20 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  title: { fontSize: 30, lineHeight: 38, fontWeight: '700' },
  subtitle: { fontSize: 14, lineHeight: 22 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
  },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 14 },
  filters: { gap: 8 },
  filter: {
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 9,
    justifyContent: 'center',
  },
  filterText: { fontSize: 13, fontWeight: '700' },
  error: { padding: 16, borderRadius: 11, gap: 8 },
  retry: { minHeight: 48, justifyContent: 'center' },
  loader: { marginVertical: 24 },
  empty: {
    padding: 24,
    borderWidth: 1,
    borderRadius: 18,
    gap: 14,
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 20, fontWeight: '700' },
  action: {
    minHeight: 48,
    borderRadius: 9,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
});
