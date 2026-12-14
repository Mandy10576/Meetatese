import { describe, expect, it } from 'vitest';
import { loginSchema, profileSchema, resetSchema, signupSchema } from './auth';

const signup = (over: Record<string, string> = {}) =>
  signupSchema.safeParse({ fullName: 'Rohan Mehta', email: 'Rohan@Example.com ', password: 'linen123', confirmPassword: 'linen123', ...over });

describe('sign-up form', () => {
  it('accepts good details and tidies the email', () => {
    const r = signup();
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBe('rohan@example.com');
  });
  it.each([
    ['short password', { password: 'ab1', confirmPassword: 'ab1' }],
    ['password without a number', { password: 'linenlinen', confirmPassword: 'linenlinen' }],
    ['password without a letter', { password: '12345678', confirmPassword: '12345678' }],
    ['password over 72 characters', { password: 'a1'.repeat(37), confirmPassword: 'a1'.repeat(37) }],
    ['passwords that differ', { confirmPassword: 'linen124' }],
    ['bad email', { email: 'rohan@' }],
    ['one-letter name', { fullName: 'R' }],
    ['very long name', { fullName: 'R'.repeat(121) }],
  ])('refuses %s', (_, over) => expect(signup(over).success).toBe(false));
});

describe('sign-in form', () => {
  it('needs a password', () => expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false));
});

describe('password reset form', () => {
  it('uses the same password rules', () => {
    expect(resetSchema.safeParse({ password: 'linen123', confirmPassword: 'linen123' }).success).toBe(true);
    expect(resetSchema.safeParse({ password: 'linen', confirmPassword: 'linen' }).success).toBe(false);
  });
});

describe('profile form', () => {
  it.each(['9825098250', '6000000000', ''])('accepts mobile "%s"', (phone) =>
    expect(profileSchema.safeParse({ fullName: 'Rohan', phone }).success).toBe(true));
  it.each(['5825098250', '982509825', '98250982501', '+919825098250', 'abcdefghij'])('refuses mobile "%s"', (phone) =>
    expect(profileSchema.safeParse({ fullName: 'Rohan', phone }).success).toBe(false));
});
