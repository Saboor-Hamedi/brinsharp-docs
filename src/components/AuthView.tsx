import { memo, useState } from 'react';
import { authClient } from '../lib/auth';
import { AuthMode, SafeUser } from '../types/docs';

interface AuthViewProps {
  initialMode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onAuthenticated: (user: SafeUser, bookmarks: string[], mode: AuthMode) => void;
  onBrowseDocs: () => void;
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

export const AuthView = memo(function AuthView({
  initialMode,
  onAuthenticated,
}: AuthViewProps) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<'google' | 'switch' | null>(null);
  const [rememberedGoogle, setRememberedGoogle] = useState(() =>
    authClient.getRememberedGoogleAccount()
  );

  const rememberedFirstName = rememberedGoogle?.name?.trim().split(/\s+/)[0] || '';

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
    <section className="auth-ambient lumina-view-enter relative flex min-h-[calc(100svh-60px)] items-center justify-center px-4 py-10 sm:min-h-[calc(100svh-64px)]">
      <div className="flex w-full max-w-[280px] flex-col items-center gap-3">
        {error && (
          <p
            role="alert"
            className="w-full rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-center text-xs leading-snug font-medium text-rose-600 dark:text-rose-300"
          >
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGoogleSignIn(false)}
          className="lumina-focus-ring inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--text)] shadow-sm transition-all duration-150 hover:border-[var(--signal)]/60 hover:bg-[var(--soft)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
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
            className="cursor-pointer py-1 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)] disabled:opacity-50"
          >
            {submittingAction === 'switch' ? 'Opening…' : 'Use a different account'}
          </button>
        )}
      </div>
    </section>
  );
});
