import { z } from 'zod';

// Limits match the checks in the database.
const slug = z.string().trim().min(1, 'Enter a web address name.').max(160).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and single hyphens.');
const money = z.coerce.number({ invalid_type_error: 'Enter an amount.' }).positive('Price must be more than 0.').max(1_000_000, 'That price is too high.');
const wholeNumber = z.coerce.number({ invalid_type_error: 'Enter a number.' }).int('Use a whole number.');
const optionalMoney = z.preprocess((v) => (v === '' || v === null ? undefined : v), money.optional());
const sku = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{2,63}$/, '3–64 letters, numbers, hyphens or underscores.');

export const taxonomySchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(80, 'Keep the name under 80 characters.'),
  slug,
  description: z.string().trim().max(500, 'Keep this under 500 characters.'),
  isActive: z.boolean(),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Enter the product name.').max(160, 'Name is too long.'),
  slug,
  subtitle: z.string().trim().max(200, 'Keep this under 200 characters.'),
  description: z.string().trim().max(5000, 'Keep this under 5000 characters.'),
  categoryId: z.string().min(1, 'Choose a category.'),
  brandId: z.string(),
  status: z.enum(['draft', 'active', 'archived']),
  featured: z.boolean(),
  fabric: z.string().trim().max(200),
  collar: z.string(),
  fit: z.string(),
  lea: z.string().trim().max(40),
  gsm: z.string().trim().regex(/^([0-9]{2,4})?$/, 'Enter the weight as a number, such as 145.'),
  buttons: z.string().trim().max(120),
  finish: z.string().trim().max(120),
  care: z.string().trim().max(1000),
  stylePairing: z.string().trim().max(500, 'Keep this under 500 characters.'),
  keywords: z.string().max(1500, 'Too many keywords.'),
  seoTitle: z.string().trim().max(120, 'Keep the page title under 120 characters (about 60 shows in Google).'),
  seoDescription: z.string().trim().max(320, 'Keep this under 320 characters (about 155 shows in Google).'),
  imageAlt: z.string().trim().max(200, 'Keep this under 200 characters.'),
});

export const variantBatchSchema = z
  .object({
    colorName: z.string().trim().min(1, 'Enter the colour name.').max(60),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a colour.'),
    sizes: z.array(z.string()).min(1, 'Choose at least one size.'),
    price: money,
    compareAtPrice: optionalMoney,
    stock: wholeNumber.min(0, 'Stock cannot be negative.').max(100_000),
    skuPrefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{1,40}$/, '2–41 letters, numbers, hyphens or underscores.'),
  })
  .refine((v) => v.compareAtPrice === undefined || v.compareAtPrice >= v.price, {
    message: 'The original price cannot be lower than the selling price.', path: ['compareAtPrice'],
  });

export const variantEditSchema = z
  .object({
    sku, price: money, compareAtPrice: optionalMoney,
    lowStock: wholeNumber.min(0, 'Cannot be negative.').max(10_000),
    isActive: z.boolean(),
  })
  .refine((v) => v.compareAtPrice === undefined || v.compareAtPrice >= v.price, {
    message: 'The original price cannot be lower than the selling price.', path: ['compareAtPrice'],
  });

export const stockSchema = z.object({
  action: z.enum(['purchase', 'return', 'damage', 'adjustment-add', 'adjustment-remove']),
  quantity: wholeNumber.min(1, 'Enter at least 1.').max(100_000),
  reason: z.string().trim().min(3, 'Say why the stock is changing.').max(200),
});

export const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export type TaxonomyValues = z.infer<typeof taxonomySchema>;
export type ProductValues = z.infer<typeof productSchema>;
export type VariantBatchValues = z.infer<typeof variantBatchSchema>;
export type VariantEditValues = z.infer<typeof variantEditSchema>;
export type StockValues = z.infer<typeof stockSchema>;
