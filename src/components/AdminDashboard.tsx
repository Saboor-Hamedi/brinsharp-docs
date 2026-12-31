import { memo, useState } from 'react';
import { Download, Lock, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  AdminTab,
  DocCategory,
  DocFeedback,
  DocPost,
  DocStatus,
  SafeUser,
  SiteConfig,
  ThemeMode,
} from '../types/docs';
import { ConfirmDialog } from './ConfirmDialog';
import { ExportCenter } from './ExportCenter';
import { AdminAuditTab } from './admin/AdminAuditTab';
import { AdminDownloadsTab } from './admin/AdminDownloadsTab';
import { AdminFeedbackTab } from './admin/AdminFeedbackTab';
import { AdminPostsTab } from './admin/AdminPostsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { AdminUsersTab } from './admin/AdminUsersTab';

interface AdminDashboardProps {
  user: SafeUser | null;
  posts: DocPost[];
  categories: DocCategory[];
  feedbackMap: Record<string, DocFeedback>;
  config: SiteConfig;
  theme: ThemeMode;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onRequireSignIn: () => void;
  onBackToHome: () => void;
  onNewPost: () => void;
  onEditPost: (post: DocPost) => void;
  onDuplicatePost: (post: DocPost) => void;
  onDeletePost: (postId: string) => void;
  onStatusChange: (postId: string, status: DocStatus) => void;
  onToggleFeatured: (postId: string, featured: boolean) => void;
  onViewPost: (postId: string) => void;
  onUpdateConfig: (config: SiteConfig) => void;
  onUpdateCategories: (categories: DocCategory[]) => void;
  onImportPosts: (
    posts: DocPost[],
    categories: DocCategory[] | undefined,
    mode: 'merge' | 'replace'
  ) => void;
  onResetDefaults: () => void;
  onNotify: (message: string) => void;
  needsSeed?: boolean;
  syncingBrain?: boolean;
}

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'users', label: 'Users & Access' },
  { id: 'audit', label: 'Activity' },
  { id: 'export', label: 'Export & Backup' },
  { id: 'settings', label: 'Settings' },
];

export const AdminDashboard = memo(function AdminDashboard({
  user,
  posts,
  categories,
  feedbackMap,
  config,
  theme,
  activeTab,
  onTabChange,
  onRequireSignIn,
  onBackToHome,
  onNewPost,
  onEditPost,
  onDuplicatePost,
  onDeletePost,
  onStatusChange,
  onToggleFeatured,
  onViewPost,
  onUpdateConfig,
  onUpdateCategories,
  onImportPosts,
  onResetDefaults,
  onNotify,
  needsSeed = false,
  syncingBrain = false,
}: AdminDashboardProps) {
  const [deleteTarget, setDeleteTarget] = useState<DocPost | null>(null);

  if (!user || user.accessRole !== 'admin') {
    const signedIn = Boolean(user);
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-md items-center px-4 py-16">
        <div className="soothing-card w-full rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--soft)]">
            {signedIn ? (
              <ShieldAlert className="h-5 w-5 text-amber-400" />
            ) : (
              <Lock className="h-5 w-5 text-[var(--signal)]" />
            )}
          </div>
          <h1 className="font-display text-lg font-semibold text-[var(--text)]">
            {signedIn ? 'Administrator access required' : 'Sign in required'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
            {signedIn
              ? 'Administrator permissions are required to manage documentation posts and workspace settings.'
              : 'The Admin Console is restricted to authenticated administrators. Please sign in to continue.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {!signedIn && (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="lumina-focus-ring rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onBackToHome}
              className="lumina-focus-ring rounded-full border border-[var(--line)] bg-[var(--soft)] px-5 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              Back to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabLabel =
    activeTab === 'posts'
      ? 'Posts Management'
      : activeTab === 'feedback'
      ? 'Feedback Analytics'
      : activeTab === 'users'
      ? 'Users & Access'
      : activeTab === 'audit'
      ? 'Activity Log'
      : activeTab === 'export'
      ? 'Export & Backup'
      : 'Settings';

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-5 pb-12 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-4 sm:items-end sm:pb-5">
        <div className="min-w-0">
          <p className="text-[11px] text-[var(--subtle)] sm:text-xs">Admin / {tabLabel}</p>
          <h1 className="mt-0.5 truncate font-display text-xl font-semibold tracking-tight text-[var(--text)] sm:text-2xl">
            Documentation Console
          </h1>
          <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
            {config.siteName} · {user.name}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={syncingBrain}
            onClick={onResetDefaults}
            aria-label="Sync docs from GitHub brain/"
            title="Sync all live docs from GitHub brain/ and remove stale docs"
            className="lumina-focus-ring inline-flex h-8 w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] disabled:opacity-60 sm:h-9 sm:w-auto sm:px-3"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingBrain ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{syncingBrain ? 'Syncing...' : 'Sync GitHub'}</span>
          </button>
          {activeTab !== 'export' && (
            <button
              type="button"
              onClick={() => onTabChange('export')}
              aria-label="Export & backup"
              title="Export & backup"
              className="lumina-focus-ring inline-flex h-8 w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] sm:h-9 sm:w-auto sm:px-3"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
          <button
            type="button"
            onClick={onNewPost}
            aria-label="New post"
            className="lumina-focus-ring inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--signal)] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] sm:h-9 sm:px-3.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New Post</span>
          </button>
        </div>
      </div>

      {needsSeed && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[var(--signal)]/25 bg-[var(--signal-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--text)]">
            No documentation found in Firestore yet. Click <strong>Sync from GitHub brain/</strong> to fetch all live Markdown guides directly from the repository and write them to your database.
          </p>
          <button
            type="button"
            disabled={syncingBrain}
            onClick={onResetDefaults}
            className="lumina-focus-ring min-h-[42px] w-full shrink-0 rounded-full bg-[var(--signal)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-60 sm:min-h-0 sm:w-auto"
          >
            {syncingBrain ? 'Syncing from GitHub...' : 'Sync from GitHub brain/'}
          </button>
        </div>
      )}

      <div className="-mx-4 mt-5 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:mt-6 sm:px-0">
        <div className="inline-flex min-w-full items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--soft)] p-1 sm:min-w-0">
          {ADMIN_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`lumina-focus-ring min-h-[40px] flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:flex-none sm:px-3.5 ${
                activeTab === tab.id
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 sm:mt-7">
        {activeTab === 'posts' && (
          <AdminPostsTab
            posts={posts}
            categories={categories}
            feedbackMap={feedbackMap}
            onNewPost={onNewPost}
            onEditPost={onEditPost}
            onDuplicatePost={onDuplicatePost}
            onRequestDelete={setDeleteTarget}
            onStatusChange={onStatusChange}
            onToggleFeatured={onToggleFeatured}
            onViewPost={onViewPost}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'downloads' && (
          <AdminDownloadsTab onNotify={onNotify} />
        )}

        {activeTab === 'feedback' && (
          <AdminFeedbackTab
            posts={posts}
            categories={categories}
            feedbackMap={feedbackMap}
            onViewPost={onViewPost}
            onEditPost={onEditPost}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'users' && (
          <AdminUsersTab currentUserId={user.id} onNotify={onNotify} />
        )}

        {activeTab === 'audit' && <AdminAuditTab onNotify={onNotify} />}

        {activeTab === 'export' && (
          <ExportCenter
            posts={posts}
            categories={categories}
            config={config}
            currentTheme={theme}
            onImportPosts={onImportPosts}
            onResetDefaults={onResetDefaults}
            onNotify={onNotify}
          />
        )}

        {activeTab === 'settings' && (
          <AdminSettingsTab
            posts={posts}
            categories={categories}
            config={config}
            onUpdateConfig={onUpdateConfig}
            onUpdateCategories={onUpdateCategories}
            onNotify={onNotify}
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete documentation post?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.title}"? Consider exporting a backup first.`
            : ''
        }
        confirmLabel="Delete Post"
        destructive
        onConfirm={() => {
          if (deleteTarget) onDeletePost(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
});
