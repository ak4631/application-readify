import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Linking,
  ScrollView,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Text from './BrandText';
import { supabase } from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';

type Banner = {
  id: string;
  title: string;
  image_url: string;
  vendor_id: string | null;
  destination_url: string | null;
  category: string | null;
  vendor_name: string | null;
};
export default function PromotionalBanners({
  refreshKey,
  hasLocation,
}: {
  refreshKey: string;
  hasLocation: boolean;
}) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [focused, setFocused] = useState(false);
  const width = useWindowDimensions().width - 32;
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setFocused(true);
      setBanners([]);
      setIndex(0);
      const load = () =>
        supabase
          .rpc('get_promotional_banners', { p_use_saved_location: hasLocation })
          .then(({ data, error }) => {
            if (active) setBanners(error ? [] : data ?? []);
          });
      load();
      const timer = setInterval(load, 60000);
      return () => {
        active = false;
        setFocused(false);
        clearInterval(timer);
      };
    // Reload eligibility when the saved location label changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey, hasLocation]),
  );
  useEffect(() => {
    if (!focused || paused || banners.length < 2) return;
    const timer = setInterval(
      () =>
        setIndex(value => {
          const next = (value + 1) % banners.length;
          scroll.current?.scrollTo({ x: next * width, animated: true });
          return next;
        }),
      5000,
    );
    return () => clearInterval(timer);
  }, [banners.length, focused, paused, width]);
  if (!banners.length) return null;
  return (
    <View style={{ marginHorizontal: 16, marginTop: 16 }}>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        onMomentumScrollEnd={event =>
          setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
        }
      >
        {banners.map(banner => (
          <TouchableOpacity
            key={banner.id}
            accessibilityRole="link"
            accessibilityLabel={banner.title}
            onPress={() => {
              if (banner.vendor_id)
                navigation.navigate('LibraryDetails', {
                  libraryId: banner.vendor_id,
                  libraryName: banner.vendor_name ?? banner.title,
                  category: banner.category,
                });
              else if (banner.destination_url?.startsWith('https://'))
                Linking.openURL(banner.destination_url).catch(() => {});
            }}
            style={{ width }}
          >
            <Image
              source={{ uri: banner.image_url }}
              accessibilityLabel={banner.title}
              style={{ width, height: 150, borderRadius: 11 }}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 6,
        }}
      >
        <Text style={{ color: colors.subText, fontSize: 11 }}>
          Sponsored · {Math.min(index + 1, banners.length)}/{banners.length}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setPaused(v => !v)}
          style={{ padding: 8 }}
        >
          <Text style={{ color: colors.text }}>
            {paused ? 'Play' : 'Pause'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
