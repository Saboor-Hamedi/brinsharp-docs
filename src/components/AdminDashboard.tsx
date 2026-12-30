import { useState } from 'react';
import { Download, Lock, Plus, Unlock } from 'lucide-react';
import { hashPasscode } from '../lib/storage';
import {
  AdminTab,
  DocCategory,
  DocPost,
  DocStatus,
  SiteConfig,
  ThemeMode,
} from '../types/docs';
import { ConfirmDialog } from './ConfirmDialog';
import { ExportCenter } from './ExportCenter';
import { AdminPostsTab } from './admin/AdminPostsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';

interface AdminDashboardProps {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  theme: ThemeMode;
  activeTab: AdminTab;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onTabChange: (tab: AdminTab) => void;
  onNewPost: () => void;
  onEditPost: (post: DocPost) => void;
  onDuplicatePost: (post: DocPost) => void;
  onDeletePost: (postId: string) => void;
  onStatusChange: (postId: string, status: DocStatus) => void;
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
}

export function AdminDashboard({
  posts,
  categories,
  config,
  theme,
  activeTab,
  isUnlocked,
  onUnlock,
  onLock,
  onTabChange,
  onNewPost,
  onEditPost,
  onDuplicatePost,
  onDeletePost,
  onStatusChange,
  onViewPost,
  onUpdateConfig,
  onUpdateCategories,
  onImportPosts,
  onResetDefaults,
  onNotify,
}: AdminDashboardProps) {
  const [deleteTarget, setDeleteTarget] = useState<DocPost | null>(null);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState('');

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    if (!config.adminPasscodeHash) {
      onUnlock();
      return;
    }
    const hashed = await hashPasscode(unlockInput);
    if (hashed === config.adminPasscodeHash) {
      setUnlockInput('');
      onUnlock();
    } else {
      setUnlockError('Incorrect passcode. Please try again.');
    }
  };

  if (config.adminLockEnabled && !isUnlocked) {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-md items-center px-4 py-16">
        <div className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-7 shadow-lg">
          <div className="flex items-center gap-2.5 text-[var(--text)]">
            <Lock className="h-5 w-5 text-[var(--text)]" />
            <h1 className="font-display text-lg font-semibold">Admin Locked</h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
            Enter your local single-admin passcode to manage documentation posts and exports.
          </p>
          <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3">
            <input
              type="password"
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              placeholder="Passcode"
              autoFocus
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
            {unlockError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
            >
              <Unlock className="h-3.5 w-3.5" />
              <span>Unlock Admin Console</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-col gap-4 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs text-[var(--subtle)]">
            Admin / {activeTab === 'posts' ? 'Posts Management' : activeTab === 'export' ? 'Export & Backup' : 'Settings'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
            Documentation Console
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Single-admin local workspace for {config.siteName}. All changes save automatically to browser storage.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {config.adminLockEnabled && (
            <button
              type="button"
              onClick={onLock}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onTabChange('export')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Data</span>
          </button>
          <button
            type="button"
            onClick={onNewPost}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Post</span>
          </button>
        </div>
      </div>

      <div className="mt-6 flex w-fit items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1">
        {[
          { id: 'posts', label: 'Posts Management' },
          { id: 'export', label: 'Export & Backup' },
          { id: 'settings', label: 'Settings' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id as AdminTab)}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {activeTab === 'posts' && (
          <AdminPostsTab
            posts={posts}
            categories={categories}
            onNewPost={onNewPost}
            onEditPost={onEditPost}
            onDuplicatePost={onDuplicatePost}
            onRequestDelete={setDeleteTarget}
            onStatusChange={onStatusChange}
            onViewPost={onViewPost}
            onNotify={onNotify}
          />
        )}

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
}
