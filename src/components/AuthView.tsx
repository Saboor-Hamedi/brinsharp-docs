import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import {
  getPasswordStrength,
  loginAccount,
  registerAccount,
} from '../lib/auth';
import { AuthMode, SafeUser } from '../types/docs';

interface AuthViewProps {
  initialMode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onAuthenticated: (user: SafeUser, mode: AuthMode) => void;
  onBrowseDocs: () => void;
}

export function AuthView({
  initialMode,
  onModeChange,
  onAuthenticated,
  onBrowseDocs,
}: AuthViewProps) {
  const mode = initialMode;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const strength = getPasswordStrength(password);
  const strengthColors = [
    'bg-[var(--line-strong)]',
    'bg-rose-400',
    'bg-amber-400',
    'bg-emerald-400',
    'bg-[var(--signal)]',
  ];

  const switchMode = (next: AuthMode) => {
    setError('');
    setPassword('');
    setConfirmPassword('');
    onModeChange(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await registerAccount({ name, email, password })
          : await loginAccount({ email, password });

      if (result.error || !result.user) {
        setError(result.error ?? 'Unable to continue. Please check your details.');
        return;
      }
      onAuthenticated(result.user, mode);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-ambient lumina-view-enter relative flex min-h-[calc(100svh-68px)] items-center justify-center px-5 py-16">
      <div className="w-full max-w-[440px]">
        <div className="soothing-card rounded-2xl p-7 sm:p-9">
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
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              {mode === 'login'
                ? 'Sign in to access your local dashboard and saved docs.'
                : 'Set up your personal workspace account stored right in your browser.'}
            </p>
          </div>

          {/* Smooth sliding pill mode toggle */}
          <div className="relative mt-6 grid grid-cols-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] p-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-[var(--surface-elevated)] shadow-sm transition-transform duration-200 ease-out"
              style={{
                transform: mode === 'login' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))',
              }}
            />
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`relative z-10 py-1.5 text-xs font-semibold transition-colors ${
                mode === 'login' ? 'text-[var(--text)]' : 'text-[var(--muted)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`relative z-10 py-1.5 text-xs font-semibold transition-colors ${
                mode === 'register' ? 'text-[var(--text)]' : 'text-[var(--muted)]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                  Display name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Saboor Hamedi"
                    autoComplete="name"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] py-2.5 pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] transition-colors focus:border-[var(--signal)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] py-2.5 pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] transition-colors focus:border-[var(--signal)] focus:bg-[var(--surface)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] py-2.5 pl-9 pr-10 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] transition-colors focus:border-[var(--signal)] focus:bg-[var(--surface)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--subtle)] hover:text-[var(--text)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {mode === 'register' && password.length > 0 && (
                <div className="mt-2">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`h-1 rounded-full transition-colors duration-200 ${
                          strength.score >= step
                            ? strengthColors[strength.score]
                            : 'bg-[var(--line)]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 font-mono text-[10.5px] text-[var(--subtle)]">
                    Strength: {strength.label}
                  </p>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] py-2.5 pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] transition-colors focus:border-[var(--signal)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--signal)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-[11.5px] leading-relaxed text-[var(--subtle)]">
            Stored locally in your browser with salted SHA-256 password hashing.{' '}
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
}
