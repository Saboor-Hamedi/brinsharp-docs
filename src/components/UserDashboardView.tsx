import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Download,
  FilePlus2,
  Link2,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { COVER_WALLPAPERS } from '../data/luminaWallpapers';
import { getInitials } from '../lib/auth';
import { computeReadTime, computeWordCount, formatDateShort } from '../lib/exporters';
import { DocCategory, DocPost, SafeUser, ThemeMode } from '../types/docs';
import { ToggleSwitch } from './ToggleSwitch';
import { ProfileSecurityTab } from './dashboard/ProfileSecurityTab';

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

export const UserDashboardView = memo(function UserDashboardView({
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
  const isAdmin = user.accessRole === 'admin';
  const [tab, setTab] = useState<'overview' | 'bookmarks' | 'profile'>('overview');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const stats = useMemo(() => {
    let published = 0;
    let drafts = 0;
    let words = 0;
    for (const p of posts) {
      if (p.status === 'published') published += 1;
      else if (p.status === 'draft') drafts += 1;
      words += computeWordCount(p.content);
    }
    return { published, drafts, words, saved: bookmarks.length };
  }, [posts, bookmarks]);

  const recentRows = useMemo(
    () =>
      [...posts]
        .filter((p) => (isAdmin ? p.status !== 'archived' : p.status === 'published'))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5)
        .map((post) => ({
          post,
          catName: catMap.get(post.categoryId) ?? 'General',
          readTime: computeReadTime(post.content),
        })),
    [posts, isAdmin, catMap]
  );

  const bookmarkedPosts = useMemo(
    () => posts.filter((p) => bookmarks.includes(p.id)),
    [posts, bookmarks]
  );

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

  const handleCopyDocLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${window.location.pathname}?doc=${encodeURIComponent(slug)}`
      );
      onNotify('Article link copied.');
    } catch {
      onNotify('Could not copy link.');
    }
  };

  return (
    <div className="lumina-view-enter mx-auto max-w-[1360px] px-4 py-5 pb-12 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
      {/* Compact Profile Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-4 sm:gap-5 sm:pb-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
          <div
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-sm font-bold text-[#10141c] sm:h-11 sm:w-11 sm:text-base"
            style={{ backgroundColor: user.accentColor }}
          >
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-[var(--text)] sm:text-xl">
                {user.name}
              </h1>
              {isAdmin && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--signal)]">
                  <Shield className="h-3 w-3" />
                  <span className="hidden sm:inline">Admin</span>
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[var(--subtle)]">{user.email}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onNewPost}
              aria-label="New guide"
              className="lumina-focus-ring inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--signal)] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] sm:h-9 sm:px-3.5"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Guide</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="lumina-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] sm:h-9 sm:w-auto sm:px-3"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Hairline KPI Ribbon */}
      <div
        className={`grid grid-cols-2 border-b border-[var(--line)] sm:divide-x sm:divide-y-0 ${
          isAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        {[
          { label: 'Published', value: stats.published },
          ...(isAdmin ? [{ label: 'Drafts', value: stats.drafts }] : []),
          { label: 'Words', value: stats.words.toLocaleString() },
          { label: 'Saved', value: stats.saved },
        ].map((item, idx, arr) => {
          const isLastOdd = !isAdmin && idx === arr.length - 1;
          const borderMobile = isLastOdd
            ? 'col-span-2 border-t border-[var(--line)] sm:col-span-1 sm:border-t-0'
            : `${idx >= 2 ? 'border-t border-[var(--line)] sm:border-t-0' : ''} ${
                idx % 2 === 1 ? 'border-l border-[var(--line)] sm:border-l-0' : ''
              }`;
          const padClass = isLastOdd
            ? 'sm:px-6'
            : idx === 0
            ? 'pr-4 sm:pr-6'
            : idx % 2 === 1
            ? 'pl-4 sm:px-6'
            : 'pr-4 sm:px-6';
          return (
            <div key={item.label} className={`py-3 sm:py-3.5 ${borderMobile} ${padClass}`}>
              <p className="text-[11px] font-medium text-[var(--subtle)]">{item.label}</p>
              <p className="tabular-nums mt-0.5 font-display text-lg font-semibold text-[var(--text)] sm:text-xl">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Full-width 3-col tabs on phones, compact inline bar on desktop */}
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:mt-5 sm:inline-flex sm:items-center">
        {[
          { id: 'overview' as const, label: 'Overview', short: 'Overview', icon: ShieldCheck },
          { id: 'bookmarks' as const, label: `Bookmarks (${bookmarks.length})`, short: `Saved (${bookmarks.length})`, icon: Bookmark },
          { id: 'profile' as const, label: 'Profile & Security', short: 'Profile', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`lumina-focus-ring inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium transition-colors sm:px-3 ${
                active
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{item.short}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="lumina-view-enter mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:gap-5 lg:grid-cols-12">
          <div className="soothing-card rounded-xl p-4 sm:p-5 lg:col-span-7">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 sm:mb-3">
              <h2 className="font-display text-sm font-semibold text-[var(--text)] sm:text-base">
                Recently Updated
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="py-1 text-xs font-medium text-[var(--signal)] transition-colors hover:text-[var(--signal-hot)]"
                >
                  Admin Console →
                </button>
              )}
            </div>
            <div className="divide-y divide-[var(--line)]">
              {recentRows.map(({ post, catName, readTime }) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenDocs(post.id)}
                  className="group flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors sm:gap-4 sm:py-3"
                >
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--signal)] sm:truncate">
                      {post.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--subtle)]">
                      {catName} · {readTime} min · {formatDateShort(post.updatedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--subtle)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--signal)]" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 sm:space-y-5 lg:col-span-5">
            <div className="soothing-card rounded-xl p-4 sm:p-5">
              <h2 className="font-display text-sm font-semibold text-[var(--text)] sm:text-base">
                Quick Actions
              </h2>
              <div className="mt-2 divide-y divide-[var(--line)] sm:mt-3">
                <div className="flex min-h-[44px] w-full items-center justify-between py-2.5 text-sm font-medium text-[var(--text)]">
                  <span className="inline-flex items-center gap-2.5">
                    {theme === 'dark' ? (
                      <Moon className="h-4 w-4 text-[var(--signal)]" />
                    ) : (
                      <Sun className="h-4 w-4 text-[var(--signal)]" />
                    )}
                    <span>Dark Mode</span>
                  </span>
                  <ToggleSwitch
                    checked={theme === 'dark'}
                    onChange={() => onToggleTheme()}
                    ariaLabel="Toggle dark mode"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDocs()}
                  className="flex min-h-[44px] w-full items-center justify-between py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                >
                  <span>Browse Docs</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenExport}
                    className="flex min-h-[44px] w-full items-center justify-between py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Download className="h-4 w-4 text-[var(--signal)]" />
                      <span>Export &amp; Backup</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                  </button>
                )}
              </div>
            </div>

            <div className="soothing-card rounded-xl p-4 sm:p-5">
              <h2 className="font-display text-sm font-semibold text-[var(--text)] sm:text-base">
                Studio Backdrop
              </h2>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {COVER_WALLPAPERS.slice(0, 6).map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handleApplyWallpaper(wp.id, wp.label)}
                    className="lumina-focus-ring group relative aspect-[16/10] overflow-hidden rounded-lg transition-transform hover:scale-[1.03] active:scale-[0.98]"
                    title={wp.label}
                  >
                    <img
                      src={wp.value}
                      alt={wp.label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <span className="absolute inset-x-1.5 bottom-1 truncate text-left text-[10px] font-medium text-white">
                      {wp.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="lumina-view-enter soothing-card mt-5 rounded-2xl p-4 sm:mt-6 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Saved Reading List
          </h2>
          {bookmarkedPosts.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[var(--muted)]">
                No bookmarked guides yet. Click Save while reading any guide to sync it to your account.
              </p>
              <button
                type="button"
                onClick={() => onOpenDocs()}
                className="lumina-focus-ring mt-4 min-h-[44px] rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)] sm:min-h-0"
              >
                Explore Documentation
              </button>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--line)] sm:mt-4">
              {bookmarkedPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocs(post.id)}
                    className="min-w-0 text-left"
                  >
                    <p className="line-clamp-2 text-sm font-medium text-[var(--text)] hover:text-[var(--signal)] sm:truncate">
                      {post.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-[var(--subtle)] sm:truncate">
                      {post.excerpt}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyDocLink(post.slug)}
                      aria-label={`Copy link to ${post.title}`}
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-[var(--line)] p-2 text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)] sm:min-h-0 sm:min-w-0 sm:p-1.5"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(post.id)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-[var(--line)] px-4 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-rose-400/50 hover:text-rose-400 sm:min-h-0 sm:px-3 sm:py-1"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <ProfileSecurityTab
          user={user}
          onUserUpdated={onUserUpdated}
          onNotify={onNotify}
        />
      )}
    </div>
  );
});
