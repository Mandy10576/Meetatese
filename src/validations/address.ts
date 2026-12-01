import { z } from 'zod';

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
] as const;

// Limits match the checks on the `addresses` table.
export const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name.').max(120, 'Name is too long.'),
  phone: z.string().trim().regex(/^[6-9][0-9]{9}$/, 'Enter a 10-digit Indian mobile number.'),
  line1: z.string().trim().min(3, 'Enter the house number and street.').max(200, 'Keep this under 200 characters.'),
  line2: z.string().trim().max(200, 'Keep this under 200 characters.'),
  landmark: z.string().trim().max(120, 'Keep this under 120 characters.'),
  city: z.string().trim().min(2, 'Enter the city.').max(80, 'City name is too long.'),
  state: z.string().refine((v) => (INDIAN_STATES as readonly string[]).includes(v), 'Choose a state.'),
  pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Enter a 6-digit pincode.'),
  isDefault: z.boolean(),
});

export type AddressValues = z.infer<typeof addressSchema>;
