const LAST_PROVIDER_KEY = 'lumina-last-auth-provider';
const LAST_GOOGLE_EMAIL_KEY = 'lumina-last-google-email';
const LAST_GOOGLE_NAME_KEY = 'lumina-last-google-name';

export interface RememberedGoogleAccount {
  email: string;
  name: string;
}

/**
 * Stores only non-sensitive sign-in UX hints (no tokens or secrets) so returning
 * Google users skip the account picker unless they explicitly switch accounts.
 */
export function saveLastGoogleHint(email: string, name: string): void {
  try {
    localStorage.setItem(LAST_PROVIDER_KEY, 'google');
    localStorage.setItem(LAST_GOOGLE_EMAIL_KEY, email.trim().toLowerCase().slice(0, 254));
    if (name.trim()) {
      localStorage.setItem(LAST_GOOGLE_NAME_KEY, name.trim().slice(0, 60));
    }
  } catch {
    // ignore storage errors
  }
}

export function saveLastPasswordProvider(): void {
  try {
    localStorage.setItem(LAST_PROVIDER_KEY, 'password');
  } catch {
    // ignore storage errors
  }
}

export function loadRememberedGoogleAccount(): RememberedGoogleAccount | null {
  try {
    const provider = localStorage.getItem(LAST_PROVIDER_KEY);
    const email = localStorage.getItem(LAST_GOOGLE_EMAIL_KEY)?.trim() ?? '';
    const name = localStorage.getItem(LAST_GOOGLE_NAME_KEY)?.trim() ?? '';
    if (provider !== 'google' || !email) return null;
    return { email, name };
  } catch {
    return null;
  }
}

export function clearRememberedGoogleAccount(): void {
  try {
    localStorage.removeItem(LAST_GOOGLE_EMAIL_KEY);
    localStorage.removeItem(LAST_GOOGLE_NAME_KEY);
    if (localStorage.getItem(LAST_PROVIDER_KEY) === 'google') {
      localStorage.removeItem(LAST_PROVIDER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}
