import { z } from 'zod';

const email = z.string().trim().toLowerCase().min(1, 'Enter your email.').email('Enter a valid email address.').max(254);

// Keep in step with the password rules in the Supabase dashboard.
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

const fullName = z.string().trim().min(2, 'Enter your full name.').max(120, 'Name is too long.');

const matching = { message: 'Passwords do not match.', path: ['confirmPassword'] };

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const signupSchema = z
  .object({ fullName, email, password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, matching);

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, matching);

export const profileSchema = z.object({
  fullName,
  phone: z.string().trim().regex(/^([6-9][0-9]{9})?$/, 'Enter a 10-digit Indian mobile number, or leave it empty.'),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type SignupValues = z.infer<typeof signupSchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
