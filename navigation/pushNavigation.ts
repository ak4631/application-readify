import { createNavigationContainerRef } from '@react-navigation/native';
import { Linking } from 'react-native';
import { supabase } from '../lib/supabase';
import { CATEGORIES } from '../constants/categories';
import type { RootStackParamList } from './types';
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
export type NotificationDestination = {
  vendor_id?: string | null;
  service_category?: string | null;
  destination_url?: string | null;
};
let pendingInbox: { notificationId?: string } | null = null;
export async function openNotificationDestination(
  item: NotificationDestination,
) {
  if (item.vendor_id) {
    const { data, error } = await supabase
      .from('published_listings')
      .select('id,name,category')
      .eq('id', item.vendor_id)
      .maybeSingle();
    if (error || !data) throw new Error('This listing is no longer available.');
    navigationRef.navigate('LibraryDetails', {
      libraryId: data.id,
      libraryName: data.name,
      category: data.category,
    });
  } else if (item.service_category) {
    const category = CATEGORIES.find(c => c.id === item.service_category);
    if (!category) throw new Error('This service is no longer available.');
    navigationRef.navigate('CategoryListing', {
      categoryId: category.id,
      categoryName: category.name,
    });
  } else if (item.destination_url) {
    const url = new URL(item.destination_url);
    if (url.protocol !== 'https:' || url.username || url.password)
      throw new Error('This link is unavailable.');
    await Linking.openURL(item.destination_url);
  }
}
export function flushPushNavigation() {
  if (
    pendingInbox &&
    navigationRef.isReady() &&
    navigationRef.getRootState()?.routeNames.includes('Notifications')
  ) {
    const pending = pendingInbox;
    pendingInbox = null;
    navigationRef.navigate('Notifications');
    if (pending.notificationId) {
      // Fetch through the customer-scoped view rather than trusting a push destination.
      Promise.resolve(
        supabase
          .from('customer_notifications')
          .select('vendor_id,service_category,destination_url')
          .eq('id', pending.notificationId)
          .maybeSingle(),
      )
        .then(({ data, error }) => {
          if (
            !error &&
            data &&
            navigationRef.isReady() &&
            navigationRef.getRootState()?.routeNames.includes('Notifications')
          )
            openNotificationDestination(data).catch(() => {});
        })
        .catch(() => {});
    }
  }
}
export function openPushInbox(notificationId?: string) {
  pendingInbox = { notificationId };
  flushPushNavigation();
}
