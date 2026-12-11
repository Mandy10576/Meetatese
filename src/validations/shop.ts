import { z } from 'zod';

const amount = (label: string) => z.coerce.number({ invalid_type_error: `Enter ${label}.` }).min(0, 'Cannot be negative.').max(1_000_000, 'That is too high.');
const optional = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

// Limits match the checks on the `coupons` table.
export const couponSchema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, '3–30 letters, numbers, hyphens or underscores.'),
    description: z.string().trim().max(200),
    discountType: z.enum(['percentage', 'fixed']),
    discountValue: z.coerce.number({ invalid_type_error: 'Enter the discount.' }).positive('Must be more than 0.').max(1_000_000),
    minOrderAmount: amount('an amount'),
    maxDiscount: optional(z.coerce.number().positive('Must be more than 0.').max(1_000_000)),
    endsAt: z.string(),
    usageLimit: optional(z.coerce.number().int('Use a whole number.').positive('Must be at least 1.')),
    perUserLimit: z.coerce.number({ invalid_type_error: 'Enter a number.' }).int('Use a whole number.').min(1, 'Must be at least 1.'),
    isActive: z.boolean(),
  })
  .refine((v) => v.discountType !== 'percentage' || v.discountValue <= 100, { message: 'A percentage cannot be more than 100.', path: ['discountValue'] });

export const settingsSchema = z.object({
  freeShippingThreshold: amount('an amount'),
  shippingFee: amount('an amount'),
  codEnabled: z.boolean(),
  onlineEnabled: z.boolean(),
});

export type CouponValues = z.infer<typeof couponSchema>;
export type SettingsValues = z.infer<typeof settingsSchema>;
