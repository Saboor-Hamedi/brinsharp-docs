import { useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { slugify } from '../../lib/exporters';
import { sanitizeHttpUrl } from '../../lib/urlSafety';
import { DocCategory, DocPost, SiteConfig } from '../../types/docs';

interface AdminSettingsTabProps {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  onUpdateConfig: (config: SiteConfig) => void;
  onUpdateCategories: (categories: DocCategory[]) => void;
  onNotify: (message: string) => void;
}

export function AdminSettingsTab({
  posts,
  categories,
  config,
  onUpdateConfig,
  onUpdateCategories,
  onNotify,
}: AdminSettingsTabProps) {
  const [siteName, setSiteName] = useState(config.siteName);
  const [tagline, setTagline] = useState(config.tagline);
  const [repoUrl, setRepoUrl] = useState(config.repoUrl);
  const [adminName, setAdminName] = useState(config.adminName);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    setSiteName(config.siteName);
    setTagline(config.tagline);
    setRepoUrl(config.repoUrl);
    setAdminName(config.adminName);
  }, [config.siteName, config.tagline, config.repoUrl, config.adminName]);

  const isDirty =
    siteName !== config.siteName ||
    tagline !== config.tagline ||
    repoUrl !== config.repoUrl ||
    adminName !== config.adminName;

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const rawRepo = repoUrl.trim();
    const safeRepo = rawRepo ? sanitizeHttpUrl(rawRepo, '') : '';
    if (rawRepo && !safeRepo) {
      onNotify('Repository URL must start with https:// or http://.');
      return;
    }
    onUpdateConfig({
      ...config,
      siteName: siteName.trim() || 'Brinsharp',
      tagline: tagline.trim(),
      repoUrl: safeRepo,
      adminName: adminName.trim() || 'Admin',
    });
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    const id = slugify(name);
    if (categories.some((c) => c.id === id)) {
      onNotify('A category with that name already exists.');
      return;
    }
    onUpdateCategories([
      ...categories,
      { id, name, description: '', order: categories.length + 1 },
    ]);
    setNewCategoryName('');
    onNotify(`Added category "${name}".`);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Site Metadata */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6 lg:col-span-7"
      >
        <h2 className="font-display text-base font-semibold text-[var(--text)]">
          Site Metadata
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
              Site Name
            </label>
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:min-h-0 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
              Admin Display Name
            </label>
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:min-h-0 sm:text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
            Repository URL
          </label>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 font-mono text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:min-h-0 sm:text-xs"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
            Tagline
          </label>
          <textarea
            rows={3}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full resize-none rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2.5 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none sm:py-2 sm:text-sm"
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <button
            type="submit"
            disabled={!isDirty}
            className="lumina-focus-ring min-h-[44px] w-full rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:bg-[var(--signal-hot)] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:w-auto"
          >
            {isDirty ? 'Save Settings' : 'All Changes Saved'}
          </button>
          {isDirty && (
            <span className="text-center text-[11px] text-[var(--subtle)] sm:text-left">
              Unsaved changes
            </span>
          )}
        </div>

        {/* Social Share / OpenGraph Meta Card Preview */}
        <div className="border-t border-[var(--line)] pt-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text)]">
              Social Share Card (OpenGraph)
            </span>
            <span className="font-mono text-[10.5px] text-[var(--subtle)]">
              /og-image.jpg · 1200×630
            </span>
          </div>
          <div className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--soft)]">
            <img
              src="/og-image.jpg"
              alt="Brinsharp Documentation OpenGraph social share card"
              className="aspect-[1200/630] w-full object-cover"
              loading="lazy"
            />
            <div className="border-t border-[var(--line)] px-3.5 py-2.5">
              <p className="truncate font-display text-xs font-semibold text-[var(--text)]">
                {siteName.trim() || config.siteName} – Local-First Workspace Docs
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                {tagline.trim() || config.tagline}
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Right column: Categories + Active Security Protections */}
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Categories
          </h2>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {categories.map((cat) => {
              const count = posts.filter((p) => p.categoryId === cat.id).length;
              return (
                <li
                  key={cat.id}
                  className="flex min-h-[44px] items-center justify-between gap-2 py-2 text-xs text-[var(--muted)] sm:min-h-0"
                >
                  <span className="truncate">{cat.name}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-[var(--subtle)]">
                      {count} {count === 1 ? 'post' : 'posts'}
                    </span>
                    {count === 0 && categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateCategories(categories.filter((c) => c.id !== cat.id));
                          onNotify(`Removed empty category "${cat.name}".`);
                        }}
                        aria-label={`Remove ${cat.name}`}
                        className="grid min-h-[38px] min-w-[38px] place-items-center rounded-lg text-[var(--subtle)] transition-colors hover:bg-rose-500/10 hover:text-red-600 dark:hover:text-red-400 sm:min-h-0 sm:min-w-0 sm:p-1"
                      >
                        <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none sm:min-h-0 sm:py-1.5 sm:text-xs"
            />
            <button
              type="submit"
              className="min-h-[44px] whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--soft)] sm:min-h-0 sm:px-3 sm:py-1.5"
            >
              Add
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--signal)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text)]">
              Security Controls
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            Authentication and role-based access are enforced directly by Firebase Authentication and Cloud Firestore security rules.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-[var(--muted)]">
            {[
              'Verified Google Sign-In managed by Firebase Auth',
              'Drafts, revisions, and audit logs restricted to admins',
              'Admin role backed by protected /admins marker docs',
              'Client-side trigram search avoids extra Firestore reads',
              'Profile updates locked to each signed-in account owner',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--signal)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
