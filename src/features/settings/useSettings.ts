import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase/client';
import { FREE_SHIPPING_THRESHOLD } from '../../data/products.js';

export interface StoreSettings {
  freeShippingThreshold: number;
  shippingFee: number;
  codEnabled: boolean;
  onlineEnabled: boolean;
}

// Used while loading, and when Supabase is not configured.
const DEFAULTS: StoreSettings = { freeShippingThreshold: FREE_SHIPPING_THRESHOLD as number, shippingFee: 99, codEnabled: true, onlineEnabled: false };

export const SETTINGS_KEY = ['settings'] as const;

export async function fetchSettings(): Promise<StoreSettings> {
  if (!supabase) return DEFAULTS;
  const { data, error } = await supabase.from('store_settings').select('*').single();
  if (error) throw error;
  return { freeShippingThreshold: Number(data.free_shipping_threshold), shippingFee: Number(data.shipping_fee), codEnabled: data.cod_enabled, onlineEnabled: data.online_enabled };
}

export function useSettings(): StoreSettings {
  const { data } = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings, staleTime: 5 * 60_000 });
  return data ?? DEFAULTS;
}
