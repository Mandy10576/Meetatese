import { supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';
import type { AddressValues } from '../../validations/address';

export type Address = Database['public']['Tables']['addresses']['Row'];

function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

const toRow = (v: AddressValues) => ({
  full_name: v.fullName,
  phone: v.phone,
  line1: v.line1,
  line2: v.line2 || null,
  landmark: v.landmark || null,
  city: v.city,
  state: v.state,
  pincode: v.pincode,
  is_default: v.isDefault,
});

export async function listAddresses(userId: string): Promise<Address[]> {
  // Staff are allowed to read every address, so always filter to this user.
  const { data, error } = await client()
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

/** Creates or updates. The database keeps only one default address per user. */
export async function saveAddress(userId: string, values: AddressValues, id?: string): Promise<void> {
  const table = client().from('addresses');
  const query = id
    ? table.update(toRow(values)).eq('id', id).eq('user_id', userId)
    : table.insert({ ...toRow(values), user_id: userId });
  // .single() turns "nothing was changed" into an error.
  const { error } = await query.select('id').single();
  if (error) throw error;
}

export async function setDefaultAddress(userId: string, id: string): Promise<void> {
  const { error } = await client()
    .from('addresses')
    .update({ is_default: true })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .single();
  if (error) throw error;
}

export async function deleteAddress(userId: string, id: string): Promise<void> {
  const { error } = await client().from('addresses').delete().eq('id', id).eq('user_id', userId).select('id').single();
  if (error) throw error;
}
