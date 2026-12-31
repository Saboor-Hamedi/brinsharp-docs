import { useEffect, useState } from 'react';
import { Laptop, Shield } from 'lucide-react';
import { AVATAR_ACCENTS, authClient } from '../../lib/auth';
import { SafeUser } from '../../types/docs';

interface ProfileSecurityTabProps {
  user: SafeUser;
  onUserUpdated: (user: SafeUser) => void;
  onNotify: (msg: string) => void;
}

export function ProfileSecurityTab({
  user,
  onUserUpdated,
  onNotify,
}: ProfileSecurityTabProps) {
  const isAdmin = user.accessRole === 'admin';
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [accentColor, setAccentColor] = useState(user.accentColor);
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setName(user.name);
    setBio(user.bio);
    setAccentColor(user.accentColor);
  }, [user.name, user.bio, user.accentColor]);

  const isDirty =
    name.trim() !== user.name.trim() ||
    bio.trim() !== user.bio.trim() ||
    accentColor !== user.accentColor;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await authClient.updateProfile({ name, bio, accentColor });
      if (!res.ok || !res.data?.user) {
        setProfileError(res.error ?? 'Unable to update profile.');
        return;
      }
      onUserUpdated(res.data.user);
      onNotify('Profile saved to Firestore.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="lumina-view-enter mt-5 grid grid-cols-1 gap-5 sm:mt-6 sm:gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <form onSubmit={handleSaveProfile} className="soothing-card space-y-4 rounded-2xl p-4 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Profile Settings
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                Display name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:min-h-0 sm:text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                {isAdmin ? 'Access role' : 'Account email'}
              </label>
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--soft)]/60 px-3 text-sm text-[var(--muted)] sm:min-h-0 sm:h-[38px]">
                {isAdmin && <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--signal)]" />}
                <span className="truncate">
                  {isAdmin ? 'Administrator (verified)' : user.email}
                </span>
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Bio</label>
            <textarea
              rows={3}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2.5 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:py-2 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--muted)]">
              Avatar accent
            </label>
            <div className="flex flex-wrap gap-3 sm:gap-2">
              {AVATAR_ACCENTS.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  onClick={() => setAccentColor(sw.value)}
                  title={sw.label}
                  aria-label={`Set avatar accent to ${sw.label}`}
                  aria-pressed={accentColor === sw.value}
                  className={`lumina-focus-ring h-10 w-10 rounded-full border-2 transition-transform hover:scale-110 active:scale-95 sm:h-7 sm:w-7 ${
                    accentColor === sw.value ? 'scale-105 border-[var(--text)]' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: sw.value }}
                />
              ))}
            </div>
          </div>
          {profileError && (
            <p className="text-xs font-medium text-rose-500 dark:text-rose-300">{profileError}</p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <button
              type="submit"
              disabled={savingProfile || !isDirty}
              className="lumina-focus-ring min-h-[44px] w-full rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:bg-[var(--signal-hot)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:w-auto"
            >
              {savingProfile ? 'Saving…' : isDirty ? 'Save Profile' : 'Saved'}
            </button>
            {isDirty && !savingProfile && (
              <span className="text-center text-[11px] text-[var(--subtle)] sm:text-left">
                Unsaved changes
              </span>
            )}
          </div>
        </form>
      </div>

      <div className="lg:col-span-5">
        <div className="soothing-card space-y-4 rounded-2xl p-4 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Authentication &amp; Security
          </h2>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--soft)]/60 p-3.5 sm:p-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-[var(--surface)]">
              <Laptop className="h-4 w-4 text-[var(--signal)]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text)]">
                {authClient.getAuthProviderLabel()} (Active)
              </p>
              <p className="mt-0.5 break-all font-mono text-[11px] text-[var(--subtle)] sm:truncate">
                {user.email}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Your session stays signed in on this browser automatically via Firebase Authentication until you sign out.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
