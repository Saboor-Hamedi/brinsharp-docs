import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Download,
  FilePlus2,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { COVER_WALLPAPERS } from '../data/luminaWallpapers';
import {
  AVATAR_ACCENTS,
  changeAccountPassword,
  getInitials,
  updateAccountProfile,
} from '../lib/auth';
import { computeReadTime, computeWordCount, formatDateShort } from '../lib/exporters';
import { DocCategory, DocPost, SafeUser, ThemeMode } from '../types/docs';

interface UserDashboardViewProps {
  user: SafeUser;
  posts: DocPost[];
  categories: DocCategory[];
  bookmarks: string[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenDocs: (postId?: string) => void;
  onOpenAdmin: () => void;
  onOpenExport: () => void;
  onNewPost: () => void;
  onToggleBookmark: (postId: string) => void;
  onUserUpdated: (user: SafeUser) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export function UserDashboardView({
  user,
  posts,
  categories,
  bookmarks,
  theme,
  onToggleTheme,
  onOpenDocs,
  onOpenAdmin,
  onOpenExport,
  onNewPost,
  onToggleBookmark,
  onUserUpdated,
  onLogout,
  onNotify,
}: UserDashboardViewProps) {
  const [tab, setTab] = useState<'overview' | 'bookmarks' | 'profile'>('overview');
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [bio, setBio] = useState(user.bio);
  const [accentColor, setAccentColor] = useState(user.accentColor);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwError, setPwError] = useState('');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const stats = useMemo(() => {
    const published = posts.filter((p) => p.status === 'published').length;
    const drafts = posts.filter((p) => p.status === 'draft').length;
    const words = posts.reduce((acc, p) => acc + computeWordCount(p.content), 0);
    return { published, drafts, words, saved: bookmarks.length };
  }, [posts, bookmarks]);

  const recentPosts = useMemo(
    () =>
      [...posts]
        .filter((p) => p.status !== 'archived')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5),
    [posts]
  );

  const bookmarkedPosts = useMemo(
    () => posts.filter((p) => bookmarks.includes(p.id)),
    [posts, bookmarks]
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = updateAccountProfile(user.id, { name, role, bio, accentColor });
    if (updated) {
      onUserUpdated(updated);
      onNotify('Profile updated.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    const res = await changeAccountPassword(user.id, currentPassword, newPassword);
    if (!res.ok) {
      setPwError(res.error ?? 'Could not update password.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    onNotify('Password updated securely.');
  };

  const handleApplyWallpaper = (presetId: string, label: string) => {
    try {
      const raw = localStorage.getItem('lumina-preview-backdrop');
      const current = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        'lumina-preview-backdrop',
        JSON.stringify({ ...current, enabled: true, presetId, customImage: null })
      );
      onNotify(`Backdrop set to "${label}".`);
    } catch {
      // ignore
    }
  };

  return (
    <div className="lumina-view-enter mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      {/* Header Card */}
      <div className="soothing-card flex flex-col gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-center gap-4">
          <div
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold text-[#10141c] shadow-sm"
            style={{ backgroundColor: user.accentColor }}
          >
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--signal)]">
              {user.role.toUpperCase()}
            </p>
            <h1 className="truncate font-display text-2xl font-bold tracking-tight text-[var(--text)]">
              Welcome back, {user.name}
            </h1>
            <p className="truncate text-sm text-[var(--muted)]">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onNewPost}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>New Guide</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] px-4 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Published Guides', value: stats.published },
          { label: 'Active Drafts', value: stats.drafts },
          { label: 'Total Words', value: stats.words.toLocaleString() },
          { label: 'Saved Bookmarks', value: stats.saved },
        ].map((item) => (
          <div key={item.label} className="soothing-card lumina-card-hover rounded-2xl p-5">
            <p className="text-xs font-medium text-[var(--muted)]">{item.label}</p>
            <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-[var(--text)]">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mt-8 inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--soft)] p-1">
        {[
          { id: 'overview' as const, label: 'Overview', icon: ShieldCheck },
          { id: 'bookmarks' as const, label: `Bookmarks (${bookmarks.length})`, icon: Bookmark },
          { id: 'profile' as const, label: 'Profile & Security', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="lumina-view-enter mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="soothing-card rounded-2xl p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Recently Updated Guides
              </h2>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-xs font-medium text-[var(--signal)] hover:text-[var(--signal-hot)]"
              >
                Open Admin Console →
              </button>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {recentPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenDocs(post.id)}
                  className="group flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:opacity-90"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--signal)]">
                      {post.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--subtle)]">
                      {catMap.get(post.categoryId) ?? 'General'} · {computeReadTime(post.content)} min · Updated {formatDateShort(post.updatedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--subtle)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--signal)]" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="soothing-card rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Appearance &amp; Actions
              </h2>
              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--soft)] px-4 py-3 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {theme === 'dark' ? <Moon className="h-4 w-4 text-[var(--signal)]" /> : <Sun className="h-4 w-4 text-[var(--signal)]" />}
                    <span>Theme</span>
                  </span>
                  <span className="font-mono text-xs text-[var(--muted)]">
                    {theme === 'dark' ? 'Twilight Dark' : 'Calm Light'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenExport}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--soft)] px-4 py-3 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)]"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Download className="h-4 w-4 text-[var(--signal)]" />
                    <span>Export &amp; Backup</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                </button>
              </div>
            </div>

            <div className="soothing-card rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Studio Backdrop Shortcut
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Click a wallpaper to update your live preview frame.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {COVER_WALLPAPERS.slice(0, 6).map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handleApplyWallpaper(wp.id, wp.label)}
                    className="group relative aspect-[16/10] overflow-hidden rounded-lg border border-[var(--line)] transition-transform hover:scale-[1.03]"
                    title={wp.label}
                  >
                    <img src={wp.value} alt={wp.label} className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                    <span className="absolute inset-x-1 bottom-1 truncate text-[9.5px] font-medium text-white">
                      {wp.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bookmarks Tab */}
      {tab === 'bookmarks' && (
        <div className="lumina-view-enter soothing-card mt-6 rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Saved Reading List
          </h2>
          {bookmarkedPosts.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[var(--muted)]">
                No bookmarked guides yet. Click the bookmark icon while reading any doc to save it here.
              </p>
              <button
                type="button"
                onClick={() => onOpenDocs()}
                className="mt-4 rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
              >
                Explore Documentation
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[var(--line)]">
              {bookmarkedPosts.map((post) => (
                <div key={post.id} className="flex items-center justify-between gap-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenDocs(post.id)}
                    className="min-w-0 text-left"
                  >
                    <p className="truncate text-sm font-medium text-[var(--text)] hover:text-[var(--signal)]">
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--subtle)]">{post.excerpt}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(post.id)}
                    className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)] hover:border-rose-400/50 hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile & Security Tab */}
      {tab === 'profile' && (
        <div className="lumina-view-enter mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveProfile} className="soothing-card space-y-4 rounded-2xl p-6 lg:col-span-7">
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Profile Settings
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Display name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Role</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--muted)]">Avatar accent</label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_ACCENTS.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    onClick={() => setAccentColor(sw.value)}
                    title={sw.label}
                    className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                      accentColor === sw.value ? 'border-[var(--text)] scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: sw.value }}
                  />
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
            >
              Save Profile
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="soothing-card space-y-4 rounded-2xl p-6 lg:col-span-5">
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Change Password
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Current password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--muted)]">New password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            {pwError && (
              <p className="text-xs font-medium text-rose-500 dark:text-rose-300">{pwError}</p>
            )}
            <button
              type="submit"
              className="rounded-full border border-[var(--line-strong)] bg-[var(--soft)] px-5 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--signal)]"
            >
              Update Password
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
