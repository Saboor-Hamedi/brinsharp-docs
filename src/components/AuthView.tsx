import { memo, useEffect, useState } from 'react';
import { ArrowLeft, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { authClient, getInitials } from '../lib/auth';
import { GOOGLE_OAUTH_CLIENT_ID } from '../lib/firebase';
import { AuthMode, SafeUser } from '../types/docs';

interface AuthViewProps {
  initialMode: AuthMode;
  user?: SafeUser | null;
  onModeChange: (mode: AuthMode) => void;
  onAuthenticated: (user: SafeUser, bookmarks: string[], mode: AuthMode) => void;
  onLogout?: () => void;
  onGoHome?: () => void;
  onGoDashboard?: () => void;
  onBrowseDocs: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
          }) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

function GoogleMark() {
  return (
    <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

let gisLoadPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('GIS failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('GIS failed'));
    document.head.appendChild(script);
  });
  return gisLoadPromise;
}

export const AuthView = memo(function AuthView({
  initialMode,
  user = null,
  onAuthenticated,
  onLogout,
  onGoHome,
  onGoDashboard,
  onBrowseDocs,
}: AuthViewProps) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<'google' | 'switch' | null>(null);
  const [rememberedGoogle, setRememberedGoogle] = useState(() =>
    authClient.getRememberedGoogleAccount()
  );

  const rememberedFirstName = rememberedGoogle?.name?.trim().split(/\s+/)[0] || '';

  // Try in-page Google One Tap prompt so users can sign in right on the same page
  useEffect(() => {
    if (user || !GOOGLE_OAUTH_CLIENT_ID) return;
    let cancelled = false;

    void loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_OAUTH_CLIENT_ID,
          auto_select: false,
          cancel_on_tap_outside: true,
          context: 'signin',
          callback: (response) => {
            if (cancelled || !response.credential) return;
            setError('');
            setSubmitting(true);
            setSubmittingAction('google');
            void authClient
              .loginWithGoogleIdToken(response.credential)
              .then((res) => {
                if (cancelled) return;
                if (!res.ok || !res.data) {
                  setError(res.error ?? 'Unable to sign in with Google.');
                  return;
                }
                setRememberedGoogle(authClient.getRememberedGoogleAccount());
                onAuthenticated(res.data.user, res.data.bookmarks, initialMode);
              })
              .finally(() => {
                if (!cancelled) {
                  setSubmitting(false);
                  setSubmittingAction(null);
                }
              });
          },
        });
        window.google.accounts.id.prompt();
      })
      .catch(() => {
        // Silent fallback: the primary Google button always works via popup.
      });

    return () => {
      cancelled = true;
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore
      }
    };
  }, [user, initialMode, onAuthenticated]);

  const handleGoogleSignIn = async (forceAccountPicker = false) => {
    setError('');
    setSubmitting(true);
    setSubmittingAction(forceAccountPicker ? 'switch' : 'google');
    try {
      const result = await authClient.loginWithGoogle({ forceAccountPicker });
      if (!result.ok || !result.data) {
        setError(result.error ?? 'Unable to sign in with Google.');
        return;
      }
      setRememberedGoogle(authClient.getRememberedGoogleAccount());
      onAuthenticated(result.data.user, result.data.bookmarks, initialMode);
    } finally {
      setSubmitting(false);
      setSubmittingAction(null);
    }
  };

  return (
    <section
      aria-label="Account sign in"
      className="auth-ambient lumina-view-enter fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--page)]"
    >
      {/* Minimal Top Bar */}
      <div className="flex h-16 shrink-0 items-center justify-between px-4 sm:px-8">
        <button
          type="button"
          onClick={onGoHome ?? onBrowseDocs}
          className="lumina-focus-ring inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <img
            src={luminaLogo}
            alt="Brinsharp"
            width={22}
            height={22}
            draggable={false}
            className="h-[22px] w-[22px] object-contain"
          />
          <span className="font-display text-sm font-semibold text-[var(--text)]">
            Brinsharp
          </span>
        </div>
      </div>

      {/* Centered Single-Screen Card (zero scroll, zero footer) */}
      <div className="flex flex-1 items-center justify-center px-5 pb-10">
        <div className="w-full max-w-[360px] rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-elevated)]/95 p-7 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--page)] shadow-sm">
              <img
                src={luminaLogo}
                alt=""
                width={28}
                height={28}
                draggable={false}
                className="h-7 w-7 object-contain"
              />
            </div>

            {user ? (
              <>
                <div
                  className="mt-5 grid h-11 w-11 place-items-center rounded-full font-display text-sm font-bold text-[#10141c]"
                  style={{ backgroundColor: user.accentColor }}
                >
                  {getInitials(user.name)}
                </div>
                <h1 className="mt-3 font-display text-lg font-semibold text-[var(--text)]">
                  {user.name}
                </h1>
                <p className="mt-0.5 text-xs text-[var(--subtle)]">{user.email}</p>

                <div className="mt-6 flex w-full flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={onGoDashboard ?? onBrowseDocs}
                    className="lumina-focus-ring inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--signal)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Open Dashboard</span>
                  </button>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={onLogout}
                      className="lumina-focus-ring inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--muted)] transition-colors hover:border-rose-400/50 hover:text-rose-500"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign out</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-5 font-display text-xl font-bold tracking-tight text-[var(--text)]">
                  Sign in to Brinsharp
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                  Save bookmarks and manage your workspace with one click.
                </p>

                {error && (
                  <p
                    role="alert"
                    className="mt-4 w-full rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-center text-xs font-medium leading-snug text-rose-600 dark:text-rose-300"
                  >
                    {error}
                  </p>
                )}

                <div className="mt-6 flex w-full flex-col gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGoogleSignIn(false)}
                    className="lumina-focus-ring inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[var(--line-strong)] bg-[var(--page)] px-4 text-[13.5px] font-semibold text-[var(--text)] shadow-sm transition-all duration-150 hover:border-[var(--signal)]/60 hover:bg-[var(--soft)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <GoogleMark />
                    <span className="truncate">
                      {submittingAction === 'google'
                        ? 'Signing in…'
                        : rememberedFirstName
                        ? `Continue as ${rememberedFirstName}`
                        : 'Continue with Google'}
                    </span>
                  </button>

                  {rememberedGoogle && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleGoogleSignIn(true)}
                      className="h-9 w-full cursor-pointer rounded-xl text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)] disabled:opacity-50"
                    >
                      {submittingAction === 'switch' ? 'Opening…' : 'Use a different account'}
                    </button>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-[var(--line)] pt-4 text-[11px] text-[var(--subtle)] w-full">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--signal)]" />
                  <span>Verified by Google · No password stored</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
