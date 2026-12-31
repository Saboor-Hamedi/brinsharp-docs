import { memo, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Download,
  FilePlus2,
  Link2,
  LogOut,
  Shield,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { getInitials } from '../lib/auth';
import { computeReadTime, computeWordCount, formatDateShort } from '../lib/exporters';
import { DocCategory, DocPost, SafeUser, ThemeMode } from '../types/docs';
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
        .slice(0, 6)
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

  const handleCopyDocLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/docs/${encodeURIComponent(slug)}`
      );
      onNotify('Link copied.');
    } catch {
      onNotify('Could not copy link.');
    }
  };

  return (
    <div className="lumina-view-enter mx-auto max-w-[1200px] px-4 py-6 pb-14 sm:px-8 sm:py-9 lg:px-10">
      {/* Crisp Profile Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-sm font-bold text-[#10141c] sm:h-11 sm:w-11"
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
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--signal-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--signal)]">
                  <Shield className="h-3 w-3" />
                  <span>Admin</span>
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[var(--subtle)]">{user.email}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onNewPost}
              aria-label="New guide"
              className="lumina-focus-ring inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--signal)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] sm:px-3.5"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Post</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            title="Sign out"
            className="lumina-focus-ring inline-flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] transition-colors hover:border-rose-400/50 hover:text-rose-500 sm:w-auto sm:px-3"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>

      {/* Sharp KPI Strip */}
      <div
        className={`grid grid-cols-2 border-b border-[var(--line)] sm:divide-x ${
          isAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        {[
          { label: 'Published', value: stats.published },
          ...(isAdmin ? [{ label: 'Drafts', value: stats.drafts }] : []),
          { label: 'Total Words', value: stats.words.toLocaleString() },
          { label: 'Saved Guides', value: stats.saved },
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
            <div key={item.label} className={`py-3.5 sm:py-4 ${borderMobile} ${padClass}`}>
              <p className="text-[11px] font-medium text-[var(--subtle)]">{item.label}</p>
              <p className="tabular-nums mt-0.5 font-display text-xl font-semibold text-[var(--text)]">
                {item.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Consistent h-9 Segmented Tabs */}
      <div className="mt-5 grid grid-cols-3 gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:inline-flex">
        {[
          { id: 'overview' as const, label: 'Overview', short: 'Overview', icon: ShieldCheck },
          { id: 'bookmarks' as const, label: `Saved (${bookmarks.length})`, short: `Saved (${bookmarks.length})`, icon: Bookmark },
          { id: 'profile' as const, label: 'Profile', short: 'Profile', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`lumina-focus-ring inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium transition-colors sm:px-3.5 ${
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
        <div className="lumina-view-enter mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Recent Guides */}
          <div className="soothing-card rounded-xl p-4 sm:p-5 lg:col-span-8">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[var(--text)] sm:text-base">
                Recently Updated
              </h2>
              <button
                type="button"
                onClick={() => onOpenDocs()}
                className="cursor-pointer text-xs font-medium text-[var(--signal)] transition-colors hover:text-[var(--signal-hot)]"
              >
                All guides →
              </button>
            </div>
            {recentRows.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--muted)]">
                No guides published yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {recentRows.map(({ post, catName, readTime }) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onOpenDocs(post.id)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text)] transition-colors group-hover:text-[var(--signal)]">
                        {post.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--subtle)]">
                        {catName} · {readTime} min · {formatDateShort(post.updatedAt)}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--subtle)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--signal)]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Focused Shortcuts Card */}
          <div className="soothing-card rounded-xl p-4 sm:p-5 lg:col-span-4">
            <h2 className="font-display text-sm font-semibold text-[var(--text)] sm:text-base">
              Shortcuts
            </h2>
            <div className="mt-2 divide-y divide-[var(--line)]">
              <button
                type="button"
                onClick={() => onOpenDocs()}
                className="flex h-11 w-full cursor-pointer items-center justify-between text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
              >
                <span>Open Guides</span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
              </button>

              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="flex h-11 w-full cursor-pointer items-center justify-between text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Shield className="h-3.5 w-3.5 text-[var(--signal)]" />
                      <span>Admin Console</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenExport}
                    className="flex h-11 w-full cursor-pointer items-center justify-between text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="h-3.5 w-3.5 text-[var(--signal)]" />
                      <span>Export &amp; Backup</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--subtle)]" />
                  </button>
                </>
              )}
            </div>
            <p className="mt-4 border-t border-[var(--line)] pt-3 text-xs leading-relaxed text-[var(--subtle)]">
              Technical guides sync straight from the <code className="font-mono text-[11px]">brain/</code> folder in your desktop repository.
            </p>
          </div>
        </div>
      )}

      {tab === 'bookmarks' && (
        <div className="lumina-view-enter soothing-card mt-5 rounded-xl p-4 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Saved Guides
          </h2>
          {bookmarkedPosts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--muted)]">
                No saved guides yet. Bookmark any guide while reading to keep it here.
              </p>
              <button
                type="button"
                onClick={() => onOpenDocs()}
                className="lumina-focus-ring mt-4 inline-flex h-9 cursor-pointer items-center rounded-lg bg-[var(--signal)] px-4 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
              >
                Browse Guides
              </button>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[var(--line)]">
              {bookmarkedPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDocs(post.id)}
                    className="min-w-0 cursor-pointer text-left"
                  >
                    <p className="truncate text-sm font-medium text-[var(--text)] hover:text-[var(--signal)]">
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--subtle)]">
                      {post.excerpt}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyDocLink(post.slug)}
                      aria-label={`Copy link to ${post.title}`}
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)]"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(post.id)}
                      className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--muted)] transition-colors hover:border-rose-400/50 hover:text-rose-500"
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
