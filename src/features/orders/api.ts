import { supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';

export type Order = Database['public']['Tables']['orders']['Row'];
export type OrderItem = Database['public']['Tables']['order_items']['Row'];
export type OrderEvent = Database['public']['Tables']['order_status_history']['Row'];
export type Payment = Database['public']['Tables']['payments']['Row'];
export type OrderStatus = Database['public']['Enums']['order_status'];

export interface Address {
  full_name: string; phone: string; line1: string; line2: string | null; landmark: string | null;
  city: string; state: string; pincode: string;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Order placed', confirmed: 'Confirmed', processing: 'Being packed', shipped: 'Shipped',
  delivered: 'Delivered', cancelled: 'Cancelled', return_requested: 'Return requested', returned: 'Returned',
};

function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

export const addressOf = (order: Order): Address => order.shipping_address as unknown as Address;

export async function listMyOrders(userId: string) {
  // Staff can read every order, so always filter to this customer.
  const { data, error } = await client()
    .from('orders')
    .select('id, order_number, status, grand_total, created_at, order_items(product_name, quantity)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getMyOrder(userId: string, id: string) {
  const { data, error } = await client()
    .from('orders')
    .select('*, order_items(*), order_status_history(*), payments(*)')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
