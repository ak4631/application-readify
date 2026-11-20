import { supabase } from './supabase';
export async function isFavourite(userId: string, vendorId: string) {
  const { data, error } = await supabase
    .from('customer_wishlist')
    .select('vendor_id')
    .eq('user_id', userId)
    .eq('vendor_id', vendorId)
    .maybeSingle();
  if (error) throw error;
  return !!data;
}
export async function saveFavourite(
  userId: string,
  vendorId: string,
  saved: boolean,
) {
  const result = saved
    ? await supabase
        .from('customer_wishlist')
        .upsert(
          { user_id: userId, vendor_id: vendorId },
          { ignoreDuplicates: true },
        )
    : await supabase
        .from('customer_wishlist')
        .delete()
        .eq('user_id', userId)
        .eq('vendor_id', vendorId);
  if (result.error) throw result.error;
}
