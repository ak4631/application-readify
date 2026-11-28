import { Fonts } from '../constants/typography';
import Text from '../components/BrandText';
import { useAppAlert } from '../context/DialogContext';
import React, { useCallback, useRef, useState } from 'react';
import {
  useNavigation,
  useRoute,
  useFocusEffect,
} from '@react-navigation/native';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import Icon from '../components/AppIcon';
import { useTheme } from '../context/ThemeContext';
import { useStyles } from '../hooks/useStyles';
import { Radius } from '../constants/radius';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import ListingImage from '../components/ListingImage';
import WishlistButton from '../components/WishlistButton';
import { useServiceCatalog } from '../hooks/useServiceCatalog';
import { categoryName, type LibraryCategory } from '../constants/categories';
import { fetchPlans, type Plan } from '../lib/plans';
import { fetchReviews, submitReview, type Review } from '../lib/reviews';
import type { ThemeColors } from '../constants/colors';

type Library = {
  category: LibraryCategory;
  id: string;
  name: string;
  description: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  locality: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  image_url: string | null;
  average_rating: number | null;
  review_count: number;
};

function StarPicker({
  value,
  onChange,
  colors,
  styles,
}: {
  value: number;
  onChange: (rating: number) => void;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map(star => (
        <TouchableOpacity
          key={star}
          activeOpacity={0.7}
          onPress={() => onChange(star)}
        >
          <Icon
            name={star <= value ? 'star' : 'star-outline'}
            size={26}
            color={colors.warning}
            style={styles.starIcon}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function LibraryDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const Alert = useAppAlert();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { libraryId, libraryName } = route.params;

  const services = useServiceCatalog();
  const [library, setLibrary] = useState<Library | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [detailsError, setDetailsError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const reviewFormY = useRef(0);

  const scrollToReviewForm = () => {
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(reviewFormY.current - 16, 0),
        animated: true,
      });
    });
  };

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      setIsLoading(true);
      setDetailsError('');
      setLibrary(null);
      setPlans([]);

      Promise.resolve(
        supabase
          .from('published_listings')
          .select(
            'id, name, category, description, address_line_1, address_line_2, locality, city, state, postal_code, image_url, average_rating, review_count',
          )
          .eq('id', libraryId)
          .single(),
      )
        .then(({ data, error }) => {
          if (error || !data)
            throw new Error('Could not load this listing. Please try again.');
          if (!isMounted) return;
          // PostgreSQL decimals arrive as JSON strings through the backend.
          // A TypeScript cast does not turn them into runtime numbers.
          const rating =
            data.average_rating == null || data.average_rating === ''
              ? null
              : Number(data.average_rating);
          const reviewCount = Number(data.review_count);
          setLibrary({
            ...data,
            average_rating:
              rating !== null && Number.isFinite(rating) ? rating : null,
            review_count: Number.isFinite(reviewCount)
              ? Math.max(0, Math.trunc(reviewCount))
              : 0,
          } as Library);
        })
        .catch(() => {
          if (isMounted)
            setDetailsError('Could not load this listing. Please try again.');
        })
        .finally(() => {
          if (isMounted) setIsLoading(false);
        });

      fetchPlans(libraryId)
        .then(data => {
          if (isMounted) {
            setPlans(data);
          }
        })
        .catch(() => {
          if (isMounted) {
            setPlans([]);
          }
        });

      return () => {
        isMounted = false;
      };
      // Retrying repeats the focused listing request.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [libraryId, loadAttempt]),
  );

  const [reviewPage, setReviewPage] = useState(1);
  const [hasMoreReviews, setHasMoreReviews] = useState(false);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const reviewGeneration = useRef(0);
  const moreReviewsBusy = useRef(false);
  const loadMoreReviews = async () => {
    if (moreReviewsBusy.current) return;
    moreReviewsBusy.current = true;
    const generation = reviewGeneration.current;
    setLoadingMoreReviews(true);
    try {
      const rows = await fetchReviews(libraryId, reviewPage + 1);
      if (generation !== reviewGeneration.current) return;
      setReviews(current => [
        ...new Map([...current, ...rows].map(row => [row.id, row])).values(),
      ]);
      setReviewPage(page => page + 1);
      setHasMoreReviews(rows.length === 20);
    } catch {
      Alert.alert('Could not load more reviews', 'Please try again.');
    } finally {
      moreReviewsBusy.current = false;
      setLoadingMoreReviews(false);
    }
  };
  const loadReviews = useCallback(() => {
    const generation = ++reviewGeneration.current;
    setIsLoadingReviews(true);
    fetchReviews(libraryId)
      .then(rows => {
        if (generation !== reviewGeneration.current) return;
        setReviews(rows);
        setReviewPage(1);
        setHasMoreReviews(rows.length === 20);
      })
      .catch(() => {
        if (generation === reviewGeneration.current) setReviews([]);
      })
      .finally(() => {
        if (generation === reviewGeneration.current) setIsLoadingReviews(false);
      });
  }, [libraryId]);

  useFocusEffect(
    useCallback(() => {
      loadReviews();
      return () => {
        reviewGeneration.current += 1;
      };
    }, [loadReviews]),
  );

  const location = library
    ? [library.locality, library.city, library.state].filter(Boolean).join(', ')
    : '';

  const address = library
    ? [
        library.address_line_1,
        library.address_line_2,
        library.locality,
        library.city,
        library.state,
        library.postal_code,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const canBook =
    !isLoading &&
    !!library &&
    !services.loading &&
    !services.error &&
    services.enabled(library.category);
  const availablePlanCount = plans.length;
  const ratingDisplay =
    library?.average_rating != null ? library.average_rating.toFixed(1) : 'New';

  const handleSubmitReview = async () => {
    if (!session) {
      Alert.alert('Login required', 'Please log in to leave a review.');
      return;
    }
    if (reviewRating === 0) {
      Alert.alert(
        'Add a rating',
        'Please select a star rating before submitting.',
      );
      return;
    }

    setIsSubmittingReview(true);
    try {
      await submitReview({
        vendorId: libraryId,
        rating: reviewRating,
        reviewText,
      });
      setReviewRating(0);
      setReviewText('');
      loadReviews();
      Alert.alert('Thank you', 'Your review has been posted.');
    } catch (error: any) {
      Alert.alert(
        'Could not post review',
        error.message ?? 'Please try again.',
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Floating over the hero image, so it needs the inset applied
          explicitly -- a position:'absolute' child does not reliably pick up
          SafeAreaView's own top padding (unlike normal-flow header rows
          elsewhere in the app), which is what caused this to sit under the
          status bar before. */}
      <TouchableOpacity
        style={[styles.floatingBackButton, { top: insets.top + 12 }]}
        activeOpacity={0.8}
        onPress={() => navigation.goBack()}
      >
        <Icon name="chevron-back" size={20} color="#FFFFFF" />
      </TouchableOpacity>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'android' ? 24 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <ListingImage
            uri={library?.image_url}
            category={library?.category ?? route.params?.category}
            style={styles.imagePlaceholder}
          />

          <View style={styles.headerSection}>
            <Text style={styles.title}>{libraryName}</Text>
            <WishlistButton vendorId={libraryId} />
            <View style={styles.ratingRow}>
              <Icon name="star" size={14} color={colors.warning} />
              <Text style={styles.rating}>
                {ratingDisplay} · {library?.review_count ?? 0} review
                {library?.review_count === 1 ? '' : 's'}
              </Text>
            </View>
            {!!detailsError && (
              <Text accessibilityRole="alert" style={styles.loadError}>
                {detailsError}
              </Text>
            )}
            {isLoading ? (
              <ActivityIndicator
                style={styles.locationLoader}
                color={colors.primaryText}
              />
            ) : (
              location.length > 0 && (
                <Text style={styles.location}>{location}</Text>
              )
            )}
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoCard}>
              <Text style={styles.infoValue}>{availablePlanCount}</Text>
              <Text style={styles.infoLabel}>
                {availablePlanCount === 1 ? 'Plan' : 'Plans'}
              </Text>
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.infoValue}>{ratingDisplay}</Text>
              <Text style={styles.infoLabel}>Rating</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>About this space</Text>
          <Text style={styles.description}>
            {library?.description ||
              'Contact the venue for more information about this space.'}
          </Text>

          <Text style={styles.sectionTitle}>Address</Text>
          <View style={styles.addressCard}>
            <Text style={styles.addressTitle}>{libraryName}</Text>
            <Text style={styles.addressText}>
              {address || 'Address not available'}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Reviews</Text>

          <View
            style={styles.reviewFormCard}
            onLayout={event => {
              reviewFormY.current = event.nativeEvent.layout.y;
            }}
          >
            <Text style={styles.reviewFormTitle}>Write a review</Text>
            <StarPicker
              value={reviewRating}
              onChange={setReviewRating}
              colors={colors}
              styles={styles}
            />
            <TextInput
              style={[{ fontFamily: Fonts.body[400] }, styles.reviewInput]}
              placeholder="Share your experience (optional)"
              placeholderTextColor={colors.placeholder}
              value={reviewText}
              onChangeText={setReviewText}
              onFocus={scrollToReviewForm}
              multiline
              editable={!isSubmittingReview}
            />
            <TouchableOpacity
              style={[
                styles.reviewSubmitButton,
                isSubmittingReview && styles.reviewSubmitButtonDisabled,
              ]}
              activeOpacity={0.8}
              onPress={handleSubmitReview}
              disabled={isSubmittingReview}
            >
              {isSubmittingReview ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.reviewSubmitText}>Post Review</Text>
              )}
            </TouchableOpacity>
          </View>

          {isLoadingReviews ? (
            <ActivityIndicator
              color={colors.primaryText}
              style={styles.reviewsLoader}
            />
          ) : reviews.length > 0 ? (
            reviews.map(review => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewCardHeader}>
                  <Text style={styles.reviewAuthor}>
                    {review.user_name ?? 'Reader'}
                  </Text>
                  <View style={styles.reviewStars}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <Icon
                        key={star}
                        name={star <= review.rating ? 'star' : 'star-outline'}
                        size={12}
                        color={colors.warning}
                      />
                    ))}
                  </View>
                </View>
                {review.review_text && (
                  <Text style={styles.reviewText}>{review.review_text}</Text>
                )}
                {review.owner_reply && (
                  <Text style={styles.reviewText}>
                    Owner reply: {review.owner_reply}
                  </Text>
                )}
              </View>
            ))
          ) : (
            <Text style={styles.noReviewsText}>
              No reviews yet. Be the first to share your experience.
            </Text>
          )}
          {hasMoreReviews && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={loadMoreReviews}
              disabled={loadingMoreReviews}
            >
              <Text style={{ color: colors.primaryText }}>
                {loadingMoreReviews ? 'Loading…' : 'Load more reviews'}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={styles.bookingBar}>
        <View style={styles.barCopy}>
          <Text style={styles.addressTitle}>
            {categoryName(library?.category)}
          </Text>
          <Text style={styles.addressText}>
            {detailsError || services.error
              ? 'Could not check availability'
              : 'Explore access plans'}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          disabled={!canBook && !services.error && !detailsError}
          accessibilityState={{
            disabled: !canBook && !services.error && !detailsError,
          }}
          style={[
            styles.chooseButton,
            !canBook && !services.error && !detailsError && styles.disabled,
          ]}
          onPress={() =>
            detailsError
              ? setLoadAttempt(value => value + 1)
              : services.error
              ? services.retry()
              : navigation.navigate('Booking', {
                  libraryId,
                  libraryName,
                  category: library?.category,
                })
          }
        >
          <Text style={styles.bookButtonText}>
            {isLoading || services.loading
              ? 'Checking...'
              : detailsError || services.error
              ? 'Try again'
              : canBook
              ? 'Choose a plan'
              : 'Coming soon'}
          </Text>
          <Icon name="arrow-forward" size={18} color={colors.onPrimary} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loadError: { color: colors.danger, marginTop: 8 },
    disabled: { opacity: 0.5 },
    barCopy: { flex: 1 },
    bookingBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 16,
      borderTopWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    chooseButton: {
      minHeight: 52,
      paddingHorizontal: 18,
      borderRadius: 8,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    content: { flex: 1 },
    contentContainer: { paddingBottom: 32 },
    imagePlaceholder: {
      height: 264,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    floatingBackButton: {
      position: 'absolute',
      top: 12,
      left: 16,
      zIndex: 10,
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: 'rgba(0,0,0,0.35)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerSection: {
      marginHorizontal: 16,
      marginTop: -24,
      padding: 20,
      borderRadius: 26,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    title: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: '700',
      color: colors.text,
    },
    ratingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 8,
    },
    rating: { fontSize: 14, fontWeight: '600', color: colors.text },
    location: { marginTop: 5, fontSize: 14, color: colors.subText },
    locationLoader: { marginTop: 8, alignSelf: 'flex-start' },
    infoRow: {
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 20,
      marginTop: 20,
    },
    infoCard: {
      flex: 1,
      minHeight: 76,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    infoValue: { fontSize: 17, fontWeight: '700', color: colors.primaryText },
    infoLabel: { marginTop: 4, fontSize: 11, color: colors.subText },
    sectionTitle: {
      marginTop: 28,
      marginBottom: 12,
      paddingHorizontal: 20,
      fontSize: 19,
      fontWeight: '700',
      color: colors.text,
    },
    amenitiesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      paddingHorizontal: 20,
    },
    amenity: {
      width: '48%',
      minHeight: 54,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      borderRadius: 13,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    amenityIcon: { width: 28, textAlign: 'center' },
    amenityText: {
      marginLeft: 8,
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    description: {
      paddingHorizontal: 20,
      fontSize: 14,
      lineHeight: 21,
      color: colors.subText,
    },
    addressCard: {
      marginHorizontal: 20,
      padding: 16,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    addressTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    addressText: { marginTop: 5, fontSize: 13, color: colors.subText },
    reviewFormCard: {
      marginHorizontal: 20,
      padding: 16,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reviewFormTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
    starRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
    starIcon: { marginRight: 2 },
    reviewInput: {
      marginTop: 12,
      minHeight: 64,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
      color: colors.text,
      textAlignVertical: 'top',
    },
    reviewSubmitButton: {
      height: 44,
      marginTop: 12,
      borderRadius: 8,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    reviewSubmitButtonDisabled: { opacity: 0.6 },
    reviewSubmitText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    reviewsLoader: { marginTop: 16 },
    reviewCard: {
      marginHorizontal: 20,
      marginTop: 12,
      padding: 14,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reviewCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    reviewAuthor: { fontSize: 13, fontWeight: '700', color: colors.text },
    reviewStars: { flexDirection: 'row', gap: 2 },
    reviewText: {
      marginTop: 8,
      fontSize: 13,
      lineHeight: 19,
      color: colors.subText,
    },
    noReviewsText: {
      marginHorizontal: 20,
      marginTop: 4,
      fontSize: 13,
      lineHeight: 19,
      color: colors.subText,
    },
    bookButton: {
      height: 52,
      marginHorizontal: 20,
      marginTop: 24,
      borderRadius: Radius.md,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    bookButtonIcon: { marginRight: 8 },
    bookButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.onPrimary,
    },
    subscribeButton: {
      height: 52,
      marginHorizontal: 20,
      marginTop: 12,
      borderRadius: Radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    subscribeButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.primaryText,
    },
  });
