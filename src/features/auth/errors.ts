import type { AuthError } from '@supabase/supabase-js';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'The email or password is incorrect.',
  email_not_confirmed: 'Please confirm your email first. Check your inbox for the link.',
  user_already_exists: 'An account may already exist for this email. Try signing in.',
  weak_password: 'That password is too weak. Choose a longer or less common one.',
  same_password: 'Choose a password different from your current one.',
  over_email_send_rate_limit: 'Too many emails requested. Please wait a while and try again.',
  over_request_rate_limit: 'Too many attempts. Please wait a few minutes and try again.',
  email_address_not_authorized: 'We cannot send email to this address yet. Please contact support.',
  signup_disabled: 'New sign-ups are closed at the moment.',
  user_banned: 'This account has been suspended.',
};

export function authMessage(error: AuthError): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
  if (error.name === 'AuthRetryableFetchError') return 'We could not reach the server. Check your connection and try again.';
  return error.message || 'Something went wrong. Please try again.';
}
