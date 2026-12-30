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
    <div className="lumina-view-enter mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <form onSubmit={handleSaveProfile} className="soothing-card space-y-4 rounded-2xl p-6">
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
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                Access role
              </label>
              <div className="flex h-[38px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--soft)]/60 px-3 text-sm text-[var(--muted)]">
                <Shield className="h-3.5 w-3.5 text-[var(--signal)]" />
                <span>{isAdmin ? 'Administrator (verified)' : 'Member (verified)'}</span>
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
              className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--muted)]">
              Avatar accent
            </label>
            <div className="flex flex-wrap gap-2">
              {AVATAR_ACCENTS.map((sw) => (
                <button
                  key={sw.value}
                  type="button"
                  onClick={() => setAccentColor(sw.value)}
                  title={sw.label}
                  aria-label={`Set avatar accent to ${sw.label}`}
                  aria-pressed={accentColor === sw.value}
                  className={`lumina-focus-ring h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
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
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={savingProfile || !isDirty}
              className="lumina-focus-ring rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:bg-[var(--signal-hot)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {savingProfile ? 'Saving…' : isDirty ? 'Save Profile' : 'Saved'}
            </button>
            {isDirty && !savingProfile && (
              <span className="text-[11px] text-[var(--subtle)]">Unsaved changes</span>
            )}
          </div>
        </form>
      </div>

      <div className="lg:col-span-5">
        <div className="soothing-card space-y-4 rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Authentication &amp; Security
          </h2>
          <div className="flex items-start gap-3 rounded-xl border border-[var(--line)] bg-[var(--soft)]/60 p-4">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-[var(--surface)]">
              <Laptop className="h-4 w-4 text-[var(--signal)]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--text)]">Google Sign-In (Active)</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--subtle)]">
                {user.email}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Credentials and password recovery are managed by your verified Google account via Firebase Authentication.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
