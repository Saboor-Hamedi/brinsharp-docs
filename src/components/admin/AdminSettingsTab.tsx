import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { slugify } from '../../lib/exporters';
import { hashPasscode } from '../../lib/storage';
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
  const [passcodeInput, setPasscodeInput] = useState('');

  useEffect(() => {
    setSiteName(config.siteName);
    setTagline(config.tagline);
    setRepoUrl(config.repoUrl);
    setAdminName(config.adminName);
  }, [config.siteName, config.tagline, config.repoUrl, config.adminName]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      ...config,
      siteName: siteName.trim() || 'Lumina',
      tagline: tagline.trim(),
      repoUrl: repoUrl.trim(),
      adminName: adminName.trim() || 'Admin',
    });
    onNotify('Site settings saved.');
  };

  const handleSetPasscode = async () => {
    if (passcodeInput.trim().length < 4) {
      onNotify('Passcode must be at least 4 characters.');
      return;
    }
    const hash = await hashPasscode(passcodeInput.trim());
    onUpdateConfig({
      ...config,
      adminLockEnabled: true,
      adminPasscodeHash: hash,
    });
    setPasscodeInput('');
    onNotify('Local admin passcode enabled.');
  };

  const handleRemovePasscode = () => {
    onUpdateConfig({
      ...config,
      adminLockEnabled: false,
      adminPasscodeHash: null,
    });
    onNotify('Local admin passcode disabled.');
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
        className="space-y-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6 lg:col-span-7"
      >
        <h2 className="font-display text-base font-semibold text-[var(--text)]">
          Site Metadata
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
              Site Name
            </label>
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
              Admin Display Name
            </label>
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
            Repository URL
          </label>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 font-mono text-xs text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
            Tagline
          </label>
          <textarea
            rows={3}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full resize-none rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
        >
          Save Settings
        </button>

        {/* Social Share / OpenGraph Meta Card Preview */}
        <div className="border-t border-[var(--line)] pt-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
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
              alt="Lumina Documentation OpenGraph social share card"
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

      {/* Right column: Categories + Local Lock */}
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Categories
          </h2>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {categories.map((cat) => {
              const count = posts.filter((p) => p.categoryId === cat.id).length;
              return (
                <li
                  key={cat.id}
                  className="flex items-center justify-between py-2 text-xs text-[var(--muted)]"
                >
                  <span>{cat.name}</span>
                  <div className="flex items-center gap-2.5">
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
                        className="text-[var(--subtle)] transition-colors hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
              className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--soft)]"
            >
              Add
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Local Admin Lock
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Optional browser-only passcode (stored as a SHA-256 hash) to guard editing in shared sessions.
          </p>

          {config.adminLockEnabled ? (
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-[var(--signal)]">
                Enabled
              </span>
              <button
                type="button"
                onClick={handleRemovePasscode}
                className="rounded-lg border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                Disable Lock
              </button>
            </div>
          ) : (
            <div className="mt-4 flex gap-2">
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Set passcode (min 4 chars)"
                className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSetPasscode}
                className="whitespace-nowrap rounded-lg bg-[var(--signal)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
              >
                Enable
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
