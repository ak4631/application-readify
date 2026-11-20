import React, { useEffect, useState } from 'react';
import { TouchableOpacity } from 'react-native';
import Icon from './AppIcon';
import Text from './BrandText';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { isFavourite, saveFavourite } from '../lib/wishlist';
export default function WishlistButton({ vendorId }: { vendorId: string }) {
  const { session } = useAuth();
  const { colors } = useTheme();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (!session) return;
    isFavourite(session.user.id, vendorId)
      .then(value => {
        if (active) setSaved(value);
      })
      .catch(() => {
        if (active) setError('Could not load wishlist');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [session, vendorId]);
  return (
    <TouchableOpacity
      disabled={busy || !session}
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      onPress={async () => {
        if (!session) return;
        setBusy(true);
        setError('');
        try {
          await saveFavourite(session.user.id, vendorId, !saved);
          setSaved(!saved);
        } catch {
          setError('Could not update wishlist. Try again.');
        } finally {
          setBusy(false);
        }
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
      }}
    >
      <Icon
        name={saved ? 'heart' : 'heart-outline'}
        size={24}
        color={colors.text}
      />
      <Text style={{ color: error ? colors.danger : colors.text }}>
        {error || (saved ? 'Saved to wishlist' : 'Save to wishlist')}
      </Text>
    </TouchableOpacity>
  );
}
