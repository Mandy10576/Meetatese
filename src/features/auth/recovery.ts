/**
 * Remembers that this browser tab opened a password-reset email link.
 * The "new password" form is shown only while that permission is fresh.
 */
const KEY = 'mae-password-reset';
const VALID_FOR_MS = 15 * 60 * 1000;

interface Grant {
  userId: string;
  at: number;
}

export function grantPasswordReset(userId: string): void {
  const grant: Grant = { userId, at: Date.now() };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(grant));
  } catch {
    // Storage blocked: the user will be asked to use the email link again.
  }
}

export function canResetPassword(userId: string): boolean {
  try {
    const grant = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Grant | null;
    return grant !== null && grant.userId === userId && Date.now() - grant.at < VALID_FOR_MS;
  } catch {
    return false;
  }
}

export function clearPasswordReset(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
