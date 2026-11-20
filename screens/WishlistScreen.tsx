import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Text from '../components/BrandText';
import ScreenHeader from '../components/ScreenHeader';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { saveFavourite } from '../lib/wishlist';
type Item = { id: string; name: string; city: string | null; category: string };
export default function WishlistScreen() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError('');
      (async () => {
        if (!session) return;
        const saved = await supabase
          .from('customer_wishlist')
          .select('vendor_id')
          .eq('user_id', session.user.id);
        if (saved.error) throw saved.error;
        const ids = (saved.data ?? []).map(row => row.vendor_id);
        if (!ids.length) {
          if (active) setItems([]);
          return;
        }
        const result = await supabase
          .from('published_listings')
          .select('id,name,city,category')
          .in('id', ids);
        if (result.error) throw result.error;
        if (active) setItems(result.data ?? []);
      })()
        .catch(() => {
          if (active) setError('Could not load wishlist. Tap to retry.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    // Retry token intentionally recreates the loader used on screen focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [session, retry]),
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader title="Wishlist" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {loading && <ActivityIndicator color={colors.primaryText} />}
        {!!error && (
          <TouchableOpacity onPress={() => setRetry(v => v + 1)}>
            <Text style={{ color: colors.danger }}>{error}</Text>
          </TouchableOpacity>
        )}
        {!loading && !error && !items.length && (
          <Text style={{ color: colors.subText }}>
            Save your favourite spaces using the heart on a listing. Only
            currently available spaces appear here.
          </Text>
        )}
        {items.map(item => (
          <View
            key={item.id}
            style={{
              padding: 16,
              backgroundColor: colors.surface,
              borderRadius: 11,
              gap: 12,
            }}
          >
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('LibraryDetails', {
                  libraryId: item.id,
                  libraryName: item.name,
                  category: item.category,
                })
              }
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {item.name}
              </Text>
              <Text style={{ color: colors.subText }}>{item.city}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={async () => {
                if (!session) return;
                try {
                  await saveFavourite(session.user.id, item.id, false);
                  setItems(old => old.filter(row => row.id !== item.id));
                } catch {
                  setError('Could not remove space. Tap to retry.');
                }
              }}
            >
              <Text style={{ color: colors.danger }}>Remove</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
