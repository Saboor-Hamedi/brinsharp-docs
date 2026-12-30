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
    <div className="lumina-view-enter mx-auto max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      {/* Unified Header */}
      <div className="soothing-card flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className="grid h-13 w-13 shrink-0 place-items-center rounded-2xl font-display text-base font-bold text-[#10141c] shadow-sm sm:h-14 sm:w-14 sm:text-lg"
            style={{ backgroundColor: user.accentColor }}
          >
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--signal)]">
              <Shield className="h-3.5 w-3.5" />
              <span>{isAdmin ? 'Administrator' : 'Member account'}</span>
              <span aria-hidden="true" className="text-[var(--subtle)]">·</span>
              <span className="font-normal text-[var(--subtle)]">Google Sign-In</span>
            </p>
            <h1 className="truncate font-display text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
              Welcome back, {user.name}
            </h1>
            <p className="truncate text-xs text-[var(--muted)] sm:text-sm">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onNewPost}
              className="lumina-focus-ring inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New Guide</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="lumina-focus-ring inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--soft)] px-4 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Hairline KPI Ribbon (cleaner than 4 heavy boxed cards) */}
      <div className="mt-6 grid grid-cols-2 divide-y divide-[var(--line)] border-y border-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Published Guides', value: stats.published },
          {
            label: isAdmin ? 'Active Drafts' : 'Access Level',
            value: isAdmin ? stats.drafts : 'Member',
          },
          { label: 'Total Words', value: stats.words.toLocaleString() },
          { label: 'Saved Bookmarks', value: stats.saved },
        ].map((item, idx) => (
          <div
            key={item.label}
            className={`py-4 ${idx === 0 ? 'pr-4 sm:pr-6' : idx % 2 === 1 ? 'pl-4 sm:px-6' : 'pr-4 sm:px-6'}`}
          >
            <p className="text-xs font-medium text-[var(--subtle)]">{item.label}</p>
            <p className="tabular-nums mt-1 font-display text-2xl font-bold text-[var(--text)]">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Scroll-safe Responsive Tabs */}
      <div className="no-scrollbar mt-7 flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--soft)] p-1 sm:inline-flex">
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
              className={`lumina-focus-ring inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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

      {tab === 'overview' && (
        <div className="lumina-view-enter mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="soothing-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Recently Updated Guides
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="text-xs font-medium text-[var(--signal)] transition-colors hover:text-[var(--signal-hot)]"
                >
                  Open Admin Console →
                </button>
              )}
            </div>
            <div className="divide-y divide-[var(--line)]">
              {recentRows.map(({ post, catName, readTime }) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenDocs(post.id)}
                  className="group flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--signal)]">
                      {post.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--subtle)]">
                      {catName} · {readTime} min read · Updated {formatDateShort(post.updatedAt)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--subtle)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--signal)]" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="soothing-card rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Quick Actions
              </h2>
              <div className="mt-4 divide-y divide-[var(--line)]">
                <div className="flex w-full items-center justify-between py-3 text-sm font-medium text-[var(--text)]">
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
                  className="flex w-full items-center justify-between py-3 text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                >
                  <span>Browse Documentation</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenExport}
                    className="flex w-full items-center justify-between py-3 text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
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

            <div className="soothing-card rounded-2xl p-5 sm:p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text)]">
                Studio Backdrop
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Select a wallpaper for your live workspace preview.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {COVER_WALLPAPERS.slice(0, 6).map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handleApplyWallpaper(wp.id, wp.label)}
                    className="lumina-focus-ring group relative aspect-[16/10] overflow-hidden rounded-lg transition-transform hover:scale-[1.03]"
                    title={wp.label}
                  >
                    <img
                      src={wp.value}
                      alt={wp.label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <span className="absolute inset-x-1.5 bottom-1 truncate text-[10px] font-medium text-white">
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
        <div className="lumina-view-enter soothing-card mt-6 rounded-2xl p-5 sm:p-6">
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
                className="lumina-focus-ring mt-4 rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
              >
                Explore Documentation
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[var(--line)]">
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
                    <p className="truncate text-sm font-medium text-[var(--text)] hover:text-[var(--signal)]">
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--subtle)]">{post.excerpt}</p>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyDocLink(post.slug)}
                      aria-label={`Copy link to ${post.title}`}
                      className="rounded-full border border-[var(--line)] p-1.5 text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)]"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(post.id)}
                      className="rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)] transition-colors hover:border-rose-400/50 hover:text-rose-400"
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
