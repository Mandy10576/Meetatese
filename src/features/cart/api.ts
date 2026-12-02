import { supabase } from '../../lib/supabase/client';

function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

/** The signed-in user's cart, created on first use. */
export async function getCartId(userId: string): Promise<string> {
  const db = client();
  const existing = await db.from('carts').select('id').eq('user_id', userId).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.id;
  // Two tabs may create it at once; the unique user_id makes one of them lose.
  const created = await db.from('carts').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (created.error) throw created.error;
  const again = await db.from('carts').select('id').eq('user_id', userId).single();
  if (again.error) throw again.error;
  return again.data.id;
}

export async function fetchCartRows(cartId: string) {
  const { data, error } = await client().from('cart_items').select('variant_id, quantity').eq('cart_id', cartId);
  if (error) throw error;
  return data;
}

/** Sets the quantity for one variant. Zero removes it. */
export async function setCartQuantity(cartId: string, variantId: string, quantity: number): Promise<void> {
  const table = client().from('cart_items');
  const { error } = quantity <= 0
    ? await table.delete().eq('cart_id', cartId).eq('variant_id', variantId)
    : await table.upsert({ cart_id: cartId, variant_id: variantId, quantity }, { onConflict: 'cart_id,variant_id' });
  if (error) throw error;
}
