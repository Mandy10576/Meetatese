import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase/client';

export interface StoreSettings {
  /** Flat charge on a Cash on Delivery order. Prepaid orders always ship free. */
  codFee: number;
  codEnabled: boolean;
  onlineEnabled: boolean;
}

// Used while loading, and when Supabase is not configured.
const DEFAULTS: StoreSettings = { codFee: 150, codEnabled: true, onlineEnabled: false };

export const SETTINGS_KEY = ['settings'] as const;

export async function fetchSettings(): Promise<StoreSettings> {
  if (!supabase) return DEFAULTS;
  const { data, error } = await supabase.from('store_settings').select('*').single();
  if (error) throw error;
  return { codFee: Number(data.cod_fee), codEnabled: data.cod_enabled, onlineEnabled: data.online_enabled };
}

export function useSettings(): StoreSettings {
  const { data } = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings, staleTime: 5 * 60_000 });
  return data ?? DEFAULTS;
}
