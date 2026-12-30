import { memo, useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { authClient } from '../lib/auth';
import { AuthMode, SafeUser } from '../types/docs';

interface AuthViewProps {
  initialMode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onAuthenticated: (user: SafeUser, bookmarks: string[], mode: AuthMode) => void;
  onBrowseDocs: () => void;
}

export const AuthView = memo(function AuthView({
  initialMode,
  onAuthenticated,
  onBrowseDocs,
}: AuthViewProps) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const result = await authClient.loginWithGoogle();
      if (!result.ok || !result.data) {
        setError(result.error ?? 'Unable to complete Google sign-in.');
        return;
      }
      onAuthenticated(result.data.user, result.data.bookmarks, initialMode);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-ambient lumina-view-enter relative flex min-h-[calc(100svh-60px)] items-center justify-center px-4 py-12 sm:min-h-[calc(100svh-64px)] sm:px-5 sm:py-16">
      <div className="w-full max-w-[440px]">
        <div className="soothing-card rounded-2xl p-6 sm:p-9">
          <div className="flex flex-col items-center text-center">
            <div className="lumina-float mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--soft)]">
              <img
                src={luminaLogo}
                alt="Lumina"
                width={30}
                height={30}
                draggable={false}
                className="h-7 w-7 object-contain"
              />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">
              Sign in to Lumina
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
              Sync your bookmarks, send feedback, and manage documentation with Firebase Authentication.
            </p>
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-[var(--signal)]/20 bg-[var(--signal-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal)]" />
            <span>
              Protected by verified Google accounts and role-based Firestore security rules. Your bookmarks stay synced across devices.
            </span>
          </div>

          <div className="mt-6 space-y-4">
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="lumina-focus-ring inline-flex w-full items-center justify-center gap-3 rounded-full bg-[var(--signal)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-60"
            >
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="currentColor"
              >
                <path d="M21.8 10.23H12v3.9h5.61c-.24 1.3-1.66 3.81-5.61 3.81-3.38 0-6.13-2.8-6.13-6.25s2.75-6.25 6.13-6.25c1.92 0 3.2.82 3.94 1.52l2.68-2.58C16.9 2.79 14.66 1.8 12 1.8 6.37 1.8 1.8 6.37 1.8 12S6.37 22.2 12 22.2c5.89 0 9.8-4.14 9.8-9.97 0-.67-.07-1.18-.16-1.69Z" />
              </svg>
              <span>{submitting ? 'Opening Google Sign-In…' : 'Continue with Google'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-6 text-center text-[11.5px] leading-relaxed text-[var(--subtle)]">
            Need email/password login too? Enable it inside your Firebase Console under Authentication &rarr; Sign-in method.{' '}
            <button
              type="button"
              onClick={onBrowseDocs}
              className="text-[var(--signal)] underline decoration-[var(--signal)]/40 underline-offset-4 hover:text-[var(--signal-hot)]"
            >
              Browse docs as guest
            </button>
          </p>
        </div>
      </div>
    </section>
  );
});
