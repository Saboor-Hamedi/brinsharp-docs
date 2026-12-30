import { memo, useState } from 'react';
import { Download, Lock, Plus, ShieldAlert } from 'lucide-react';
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
}

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: 'posts', label: 'Posts' },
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
              ? 'Your account is a standard member. Ask a workspace administrator to grant admin privileges to manage posts and accounts.'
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
      : activeTab === 'users'
      ? 'Users & Access'
      : activeTab === 'audit'
      ? 'Activity Log'
      : activeTab === 'export'
      ? 'Export & Backup'
      : 'Settings';

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-[var(--subtle)]">Admin / {tabLabel}</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
            Documentation Console
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {config.siteName} workspace · Signed in as {user.name}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeTab !== 'export' && (
            <button
              type="button"
              onClick={() => onTabChange('export')}
              className="lumina-focus-ring inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          )}
          <button
            type="button"
            onClick={onNewPost}
            className="lumina-focus-ring inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Post</span>
          </button>
        </div>
      </div>

      {needsSeed && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[var(--signal)]/25 bg-[var(--signal-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[var(--text)]">
            Showing starter guides locally. Click <strong>Save Starter Docs to Firestore</strong> to persist categories, posts, and settings to your Firebase database.
          </p>
          <button
            type="button"
            onClick={onResetDefaults}
            className="lumina-focus-ring shrink-0 rounded-full bg-[var(--signal)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            Save Starter Docs to Firestore
          </button>
        </div>
      )}

      <div className="no-scrollbar mt-6 flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--soft)] p-1 sm:w-fit">
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`lumina-focus-ring shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-7">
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
