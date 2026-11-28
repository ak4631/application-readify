import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from '../components/AppIcon';
import Text from '../components/BrandText';
import PromotionalBanners from '../components/PromotionalBanners';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { CATEGORIES, type LibraryCategory } from '../constants/categories';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { fetchSavedLocation, locationLabel } from '../lib/location';
import { fetchNearbyVendors, type NearbyVendor } from '../lib/discovery';
import { getLibraryImage } from '../constants/dummyImages';
import { useServiceCatalog } from '../hooks/useServiceCatalog';

type Listing = Pick<
  NearbyVendor,
  | 'id'
  | 'name'
  | 'city'
  | 'image_url'
  | 'category'
  | 'average_rating'
  | 'review_count'
> & { distance_km?: number };
const HOME_CATEGORIES = CATEGORIES.filter(c => c.id !== 'exam_hub');

export default function HomeScreen() {
  const { colors } = useTheme();
  const { session, profile } = useAuth();
  const navigation = useNavigation<any>();
  const services = useServiceCatalog();
  const [nearby, setNearby] = useState<Listing[]>([]);
  const [topRated, setTopRated] = useState<Listing[]>([]);
  const [label, setLabel] = useState('Choose your location');
  const [locationReady, setLocationReady] = useState(false);
  const [hasLocation, setHasLocation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const feedOwner = useRef('');
  const userId = session?.user.id;
  const categoryKey = HOME_CATEGORIES.filter(category =>
    services.enabled(category.id),
  )
    .map(category => category.id)
    .join(',');

  useFocusEffect(
    useCallback(() => {
      if (!userId || services.loading) return;
      if (services.error) {
        setLoading(false);
        setError('Could not load services. Tap to retry.');
        return;
      }
      let active = true;
      const owner = `${userId}:${categoryKey}`;
      const firstLoad = feedOwner.current !== owner;
      setLoading(firstLoad);
      setError('');
      if (firstLoad) {
        setNearby([]);
        setTopRated([]);
      }
      const categories = HOME_CATEGORIES.filter(category =>
        categoryKey.split(',').includes(category.id),
      );
      // Public top-rated results can render before the customer's location and
      // nearby results finish. Disabled categories make no discovery requests.
      const top = Promise.all(
        categories.map(async category => {
          const { data, error: queryError } = await supabase
            .from('published_listings')
            .select(
              'id,name,city,image_url,category,average_rating,review_count',
            )
            .eq('is_active', true)
            .eq('category', category.id)
            .gt('review_count', 0)
            .order('average_rating', { ascending: false, nullsFirst: false })
            .order('review_count', { ascending: false })
            .limit(4);
          if (queryError) throw queryError;
          return (data ?? []) as Listing[];
        }),
      ).then(groups => {
        if (active) setTopRated(groups.flat());
      });
      const near = (async () => {
        const saved = await fetchSavedLocation(userId);
        if (!active) return;
        setHasLocation(!!saved);
        setLocationReady(true);
        setLabel(locationLabel(saved));
        const groups = saved
          ? await Promise.all(
              categories.map(category =>
                fetchNearbyVendors({
                  latitude: saved.latitude,
                  longitude: saved.longitude,
                  category: category.id,
                  limit: 4,
                }),
              ),
            )
          : [];
        if (active) setNearby(groups.flat());
      })().finally(() => {
        if (active) setLocationReady(true);
      });
      Promise.allSettled([top, near]).then(results => {
        if (!active) return;
        if (results.some(result => result.status === 'rejected'))
          setError('Some spaces could not load. Tap to retry.');
        else feedOwner.current = owner;
        setLoading(false);
      });
      return () => {
        active = false;
      };
      // The retry token intentionally repeats the focused load.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId, categoryKey, services.loading, services.error, refresh]),
  );

  const openCategory = (category: LibraryCategory) =>
    navigation.navigate('CategoryListing', {
      categoryId: category,
      categoryName: CATEGORIES.find(c => c.id === category)?.name,
    });
  const section = (
    title: string,
    category: LibraryCategory,
    items: Listing[],
    nearbySection: boolean,
  ) => (
    <View key={title} style={styles.section}>
      <View style={styles.row}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {title}
        </Text>
        <TouchableOpacity
          onPress={() => openCategory(category)}
          accessibilityRole="button"
          style={styles.seeAll}
        >
          <Text style={{ color: colors.text }}>See all</Text>
        </TouchableOpacity>
      </View>
      {!items.length && (
        <Text style={{ color: colors.subText, marginBottom: 12 }}>
          {nearbySection && !hasLocation
            ? 'Choose a location to find nearby spaces.'
            : services.enabled(category)
            ? 'No spaces available yet.'
            : 'Coming soon.'}
        </Text>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cards}
      >
        {items.map(item => (
          <TouchableOpacity
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`View ${item.name}`}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() =>
              navigation.navigate('LibraryDetails', {
                libraryId: item.id,
                libraryName: item.name,
                category: item.category,
              })
            }
          >
            <Image
              source={{ uri: item.image_url ?? getLibraryImage(item.id) }}
              style={styles.image}
            />
            <View style={styles.cardBody}>
              <Text
                style={{ color: colors.text, fontWeight: '700' }}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <Text style={{ color: colors.subText }}>
                {item.distance_km != null
                  ? `${item.distance_km.toFixed(1)} km away`
                  : item.city}
              </Text>
              <Text style={{ color: colors.text }}>
                {Number(item.average_rating) > 0
                  ? `★ ${item.average_rating} · ${item.review_count} reviews`
                  : 'New space'}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <View style={styles.row}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() =>
                navigation.navigate('LocationPermission', { returnTo: 'Home' })
              }
              accessibilityRole="button"
            >
              <Text numberOfLines={1} style={{ color: colors.onPrimary }}>
                ⌖ {label}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Notifications"
              onPress={() => navigation.navigate('Notifications')}
              style={{ padding: 12 }}
            >
              <Icon
                name="notifications-outline"
                size={22}
                color={colors.onPrimary}
              />
            </TouchableOpacity>
          </View>
          <Text style={[styles.title, { color: colors.onPrimary }]}>
            Hi, {profile?.full_name?.split(' ')[0] || 'there'}
          </Text>
          <Text style={{ color: colors.onPrimary }}>
            Find a space for your next step.
          </Text>
        </View>
        <ProfileCompletionNotice />
        <PromotionalBanners
          refreshKey={label}
          hasLocation={hasLocation}
          ready={locationReady}
        />
        <TouchableOpacity
          accessibilityRole="search"
          accessibilityLabel="Search spaces"
          onPress={() => navigation.navigate('Explore')}
          style={[
            styles.search,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Icon name="search-outline" size={22} color={colors.subText} />
          <Text style={{ color: colors.subText }}>
            Search spaces, areas or cities
          </Text>
        </TouchableOpacity>
        <View style={styles.categories}>
          {CATEGORIES.map(category => (
            <TouchableOpacity
              key={category.id}
              accessibilityRole="button"
              onPress={() => openCategory(category.id)}
              style={[
                styles.category,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Icon name={category.icon} size={28} color={colors.text} />
              <Text
                style={{
                  color: colors.text,
                  fontSize: 11,
                  textAlign: 'center',
                  marginTop: 8,
                }}
              >
                {category.name}
              </Text>
              {!services.loading && !services.enabled(category.id) && (
                <Text style={{ color: colors.subText, fontSize: 9 }}>
                  Coming soon
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
        {loading && (
          <ActivityIndicator
            style={{ margin: 20 }}
            color={colors.primaryText}
          />
        )}
        {!!error && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              services.retry();
              setRefresh(v => v + 1);
            }}
            style={{ padding: 20 }}
          >
            <Text style={{ color: colors.danger }}>{error}</Text>
          </TouchableOpacity>
        )}
        {(!loading || nearby.length > 0) &&
          HOME_CATEGORIES.map(c =>
            section(
              `Nearby ${c.name}`,
              c.id,
              nearby.filter(v => v.category === c.id),
              true,
            ),
          )}
        {(!loading || topRated.length > 0) &&
          HOME_CATEGORIES.map(c =>
            section(
              `Top Rated ${c.name}`,
              c.id,
              topRated.filter(v => v.category === c.id),
              false,
            ),
          )}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { padding: 20, paddingTop: 8, gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 28, fontWeight: '800' },
  search: {
    margin: 16,
    padding: 16,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 10,
  },
  categories: { flexDirection: 'row', gap: 6, paddingHorizontal: 16 },
  category: {
    flex: 1,
    minHeight: 116,
    borderWidth: 1,
    borderRadius: 10,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: 24, paddingHorizontal: 16 },
  sectionTitle: { fontSize: 19, fontWeight: '700', flex: 1 },
  seeAll: { padding: 12 },
  cards: { gap: 12 },
  card: { width: 220, borderRadius: 11, borderWidth: 1, overflow: 'hidden' },
  image: { width: '100%', height: 128 },
  cardBody: { padding: 12, gap: 4 },
});
