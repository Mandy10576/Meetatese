import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase/client';
import type { Database } from '../../types/database';
import { IMAGE_BUCKET } from '../catalog/api';
import { IMAGE_MAX_BYTES, IMAGE_TYPES, type ProductValues, type StockValues, type TaxonomyValues, type VariantBatchValues, type VariantEditValues } from '../../validations/catalog';
import { slugify } from '../catalog/options';
import type { CouponValues, SettingsValues } from '../../validations/shop';
import type { OrderStatus } from '../orders/api';

type Tables = Database['public']['Tables'];
export type Category = Tables['categories']['Row'];
export type Brand = Tables['brands']['Row'];
export type Product = Tables['products']['Row'];
export type Variant = Tables['product_variants']['Row'];
export type ImageRow = Tables['product_images']['Row'];
export type Movement = Tables['inventory_movements']['Row'];
export type Taxonomy = 'categories' | 'brands';

/** An error whose message is safe and useful to show to staff. */
export class FriendlyError extends Error {}

const MESSAGES: Record<string, string> = {
  '23505': 'That name, web address or SKU is already used.',
  '23503': 'This is still in use, so it cannot be deleted. Hide or deactivate it instead.',
  '23514': 'Those values are not allowed. Check prices and stock.',
  '42501': 'You do not have permission to do that.',
  PGRST116: 'Nothing was changed. You may not have permission, or it no longer exists.',
};

function fail(error: PostgrestError): never {
  if (error.code === '23514' && error.message.startsWith('Insufficient stock')) throw new FriendlyError(error.message);
  throw new FriendlyError(MESSAGES[error.code] ?? 'Something went wrong. Please try again.');
}

export const errorText = (error: unknown) => (error instanceof FriendlyError ? error.message : 'Something went wrong. Please try again.');

function client() {
  if (!supabase) throw new FriendlyError('Supabase is not configured.');
  return supabase;
}

// ---------------------------------------------------------------- categories and brands
export async function listTaxonomy(table: Taxonomy) {
  const query = client().from(table).select('*');
  const { data, error } = await query.order('name');
  if (error) fail(error);
  return data;
}

export async function saveTaxonomy(table: Taxonomy, v: TaxonomyValues, id?: string) {
  const row = { name: v.name, slug: v.slug, description: v.description || null, is_active: v.isActive };
  const from = client().from(table);
  const { error } = await (id ? from.update(row).eq('id', id) : from.insert(row)).select('id').single();
  if (error) fail(error);
}

export async function deleteTaxonomy(table: Taxonomy, id: string) {
  const { error } = await client().from(table).delete().eq('id', id).select('id').single();
  if (error) fail(error);
}

// ---------------------------------------------------------------- products
export async function listProducts() {
  const { data, error } = await client()
    .from('products')
    .select('id, name, slug, status, is_featured, updated_at, category:categories(name), product_variants(price, stock_quantity, reserved_quantity, low_stock_threshold, is_active), product_images(storage_path, is_primary, sort_order)')
    .order('updated_at', { ascending: false });
  if (error) fail(error);
  return data;
}

export async function getProduct(id: string) {
  const { data, error } = await client()
    .from('products')
    .select('*, product_variants(*), product_images(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) fail(error);
  return data;
}

/** Saves the product and returns its id. Attributes this form does not manage are kept. */
export async function saveProduct(v: ProductValues, existing?: Product): Promise<string> {
  const kept = existing && typeof existing.attributes === 'object' && !Array.isArray(existing.attributes) ? existing.attributes : {};
  const row = {
    name: v.name,
    slug: v.slug,
    subtitle: v.subtitle || null,
    description: v.description || null,
    category_id: v.categoryId,
    brand_id: v.brandId || null,
    status: v.status,
    is_featured: v.featured,
    style_pairing: v.stylePairing || null,
    search_keywords: [...new Set(v.keywords.split(/[\n,]/).map((k) => k.trim().toLowerCase()).filter(Boolean))].slice(0, 30),
    seo_title: v.seoTitle || null,
    seo_description: v.seoDescription || null,
    image_alt: v.imageAlt || null,
    attributes: { ...kept, fabric: v.fabric, collar: v.collar, fit: v.fit, lea: v.lea, gsm: v.gsm, buttons: v.buttons, finish: v.finish, care: v.care },
  };
  const from = client().from('products');
  const { data, error } = await (existing ? from.update(row).eq('id', existing.id) : from.insert(row)).select('id').single();
  if (error) fail(error);
  return data.id;
}

// ---------------------------------------------------------------- variants and stock
export const buildSku = (prefix: string, color: string, size: string) =>
  [prefix, slugify(color).replace(/-/g, '').slice(0, 6), size.replace(/[^A-Za-z0-9]/g, '')].join('-').toUpperCase();

/** Adds one variant per size, then records any opening stock. */
export async function addVariants(productId: string, v: VariantBatchValues) {
  const rows = v.sizes.map((size) => ({
    product_id: productId,
    sku: buildSku(v.skuPrefix, v.colorName, size),
    size,
    color_name: v.colorName,
    color_hex: v.colorHex,
    price: v.price,
    compare_at_price: v.compareAtPrice ?? null,
  }));
  const { data, error } = await client().from('product_variants').insert(rows).select('id');
  if (error) fail(error);
  if (v.stock > 0) {
    for (const row of data) {
      const { error: stockError } = await client().rpc('adjust_inventory', {
        p_variant_id: row.id, p_quantity_change: v.stock, p_reason: 'Opening stock', p_type: 'purchase',
      });
      if (stockError) throw new FriendlyError('The variants were added, but some opening stock was not recorded. Check the stock below.');
    }
  }
}

export async function updateVariant(id: string, v: VariantEditValues) {
  const { error } = await client()
    .from('product_variants')
    .update({ sku: v.sku, price: v.price, compare_at_price: v.compareAtPrice ?? null, low_stock_threshold: v.lowStock, is_active: v.isActive })
    .eq('id', id)
    .select('id')
    .single();
  if (error) fail(error);
}

export async function deleteVariant(id: string) {
  const { error } = await client().from('product_variants').delete().eq('id', id).select('id').single();
  if (error) fail(error);
}

export async function adjustStock(variantId: string, v: StockValues) {
  const remove = v.action === 'damage' || v.action === 'adjustment-remove';
  const type = v.action.startsWith('adjustment') ? 'adjustment' : (v.action as 'purchase' | 'return' | 'damage');
  const { error } = await client().rpc('adjust_inventory', {
    p_variant_id: variantId, p_quantity_change: remove ? -v.quantity : v.quantity, p_reason: v.reason, p_type: type,
  });
  if (error) fail(error);
}

export async function listMovements(variantId: string) {
  const { data, error } = await client()
    .from('inventory_movements')
    .select('*')
    .eq('variant_id', variantId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) fail(error);
  return data;
}

// ---------------------------------------------------------------- images
export async function uploadImage(productId: string, file: File, options: { color: string | null; sortOrder: number; primary: boolean; alt: string }) {
  const extension = IMAGE_TYPES[file.type];
  if (!extension) throw new FriendlyError(`${file.name}: use a JPG, PNG, WebP or AVIF image.`);
  if (file.size > IMAGE_MAX_BYTES) throw new FriendlyError(`${file.name}: the image must be 5 MB or smaller.`);

  const path = `${productId}/${crypto.randomUUID()}.${extension}`;
  const storage = client().storage.from(IMAGE_BUCKET);
  const upload = await storage.upload(path, file, { contentType: file.type, cacheControl: '31536000' });
  if (upload.error) throw new FriendlyError(`${file.name} could not be uploaded.`);

  const { error } = await client().from('product_images').insert({
    product_id: productId, storage_path: path, color_name: options.color,
    sort_order: options.sortOrder, is_primary: options.primary, alt_text: options.alt ? options.alt.slice(0, 200) : null,
  });
  if (error) {
    await storage.remove([path]); // do not leave an orphaned file behind
    fail(error);
  }
}

export async function updateImage(id: string, changes: Partial<Pick<ImageRow, 'color_name' | 'alt_text' | 'sort_order'>>) {
  const { error } = await client().from('product_images').update(changes).eq('id', id).select('id').single();
  if (error) fail(error);
}

export async function setPrimaryImage(productId: string, id: string) {
  // Only one main image is allowed, so clear the old one first.
  const clear = await client().from('product_images').update({ is_primary: false }).eq('product_id', productId).eq('is_primary', true);
  if (clear.error) fail(clear.error);
  const { error } = await client().from('product_images').update({ is_primary: true }).eq('id', id).select('id').single();
  if (error) fail(error);
}

export async function deleteImage(image: ImageRow) {
  const { error } = await client().from('product_images').delete().eq('id', image.id).select('id').single();
  if (error) fail(error);
  await client().storage.from(IMAGE_BUCKET).remove([image.storage_path]);
}

// ---------------------------------------------------------------- overview
export async function lowStockVariants() {
  const { data, error } = await client()
    .from('product_variants')
    .select('id, sku, size, color_name, stock_quantity, reserved_quantity, low_stock_threshold, product:products!inner(id, name, status)')
    .eq('is_active', true)
    .neq('product.status', 'archived')
    .order('stock_quantity')
    .limit(500);
  if (error) fail(error);
  return data.filter((v) => v.stock_quantity - v.reserved_quantity <= v.low_stock_threshold);
}

// ---------------------------------------------------------------- orders

export type Coupon = Tables['coupons']['Row'];

export async function listOrders() {
  const { data, error } = await client()
    .from('orders')
    .select('id, order_number, status, payment_method, grand_total, created_at, shipping_address, payments(status), order_items(quantity)')
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) fail(error);
  return data;
}

export async function getOrderForStaff(id: string) {
  const { data, error } = await client()
    .from('orders')
    .select('*, order_items(*), order_status_history(*), payments(*), email_outbox(id, kind, status, sent_at, last_error, created_at)')
    .eq('id', id)
    .maybeSingle();
  if (error) fail(error);
  return data;
}

/** The database enforces the same rules; this only decides which buttons to show. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['return_requested'],
  return_requested: ['returned', 'delivered'],
  cancelled: [],
  returned: [],
};

export async function changeOrderStatus(id: string, status: OrderStatus, cancelReason?: string) {
  const { error } = await client()
    .from('orders')
    .update({ status, ...(status === 'cancelled' ? { cancel_reason: cancelReason ?? null } : {}) })
    .eq('id', id)
    .select('id')
    .single();
  if (error) {
    // Our own order rules explain themselves; a raw constraint error does not.
    if (error.code === '23514' && !error.message.startsWith('new row')) throw new FriendlyError(error.message);
    fail(error);
  }
}

export async function markCashCollected(orderId: string) {
  const { error } = await client().rpc('mark_cod_collected', { p_order_id: orderId });
  if (error) {
    if (error.code === '23514') throw new FriendlyError(error.message);
    fail(error);
  }
}

// ---------------------------------------------------------------- coupons and settings
export async function listCoupons() {
  const { data, error } = await client().from('coupons').select('*').order('created_at', { ascending: false });
  if (error) fail(error);
  return data;
}

export async function saveCoupon(v: CouponValues, id?: string) {
  const row = {
    code: v.code,
    description: v.description || null,
    discount_type: v.discountType,
    discount_value: v.discountValue,
    min_order_amount: v.minOrderAmount,
    max_discount: v.discountType === 'percentage' ? v.maxDiscount ?? null : null,
    ends_at: v.endsAt ? new Date(v.endsAt).toISOString() : null,
    usage_limit: v.usageLimit ?? null,
    per_user_limit: v.perUserLimit,
    is_active: v.isActive,
  };
  const from = client().from('coupons');
  const { error } = await (id ? from.update(row).eq('id', id) : from.insert(row)).select('id').single();
  if (error) fail(error);
}

export async function deleteCoupon(id: string) {
  const { error } = await client().from('coupons').delete().eq('id', id).select('id').single();
  if (error) fail(error);
}

export async function saveSettings(v: SettingsValues) {
  const { error } = await client()
    .from('store_settings')
    .update({ free_shipping_threshold: v.freeShippingThreshold, shipping_fee: v.shippingFee, cod_enabled: v.codEnabled, online_enabled: v.onlineEnabled })
    .eq('id', true)
    .select('id')
    .single();
  if (error) fail(error);
}
