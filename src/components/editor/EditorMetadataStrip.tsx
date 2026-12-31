import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { slugify } from '../../lib/exporters';
import { DocCategory, DocStatus } from '../../types/docs';
import { LuminaDropdown } from '../LuminaDropdown';
import { ToggleSwitch } from '../ToggleSwitch';

interface EditorMetadataStripProps {
  title: string;
  slug: string;
  slugTouched: boolean;
  excerpt: string;
  categoryId: string;
  status: DocStatus;
  order: number;
  featured: boolean;
  tagsText: string;
  revisionNote: string;
  categories: DocCategory[];
  error: string | null;
  onTitleChange: (val: string) => void;
  onSlugChange: (val: string) => void;
  onExcerptChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onStatusChange: (val: DocStatus) => void;
  onOrderChange: (val: number) => void;
  onFeaturedChange: (val: boolean) => void;
  onTagsChange: (val: string) => void;
  onRevisionNoteChange: (val: string) => void;
}

export function EditorMetadataStrip({
  title,
  slug,
  slugTouched,
  excerpt,
  categoryId,
  status,
  order,
  featured,
  tagsText,
  revisionNote,
  categories,
  error,
  onTitleChange,
  onSlugChange,
  onExcerptChange,
  onCategoryChange,
  onStatusChange,
  onOrderChange,
  onFeaturedChange,
  onTagsChange,
  onRevisionNoteChange,
}: EditorMetadataStripProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const activeCategory =
    categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized';

  return (
    <div className="shrink-0 border-b border-[var(--line)] bg-[var(--gallery)] px-3 py-2.5 sm:px-6 sm:py-3">
      <div className="mx-auto max-w-7xl space-y-2.5 md:space-y-0">
        {/* Compact Title + Mobile Details Toggle */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12 md:gap-3">
          <div className="md:col-span-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-medium text-[var(--subtle)]">Title</label>
              <button
                type="button"
                onClick={() => setDetailsOpen((o) => !o)}
                aria-expanded={detailsOpen}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-[var(--signal)] hover:bg-[var(--signal-soft)] md:hidden"
              >
                <span>{detailsOpen ? 'Hide Details' : 'Details'}</span>
                {detailsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                onTitleChange(e.target.value);
                if (!slugTouched) onSlugChange(slugify(e.target.value));
              }}
              placeholder="Article title"
              className="min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-sm"
            />
            {!detailsOpen && (
              <p className="mt-1 truncate text-[11px] text-[var(--subtle)] md:hidden">
                {activeCategory} · {status}
                {featured ? ' · featured' : ''}
              </p>
            )}
          </div>

          <div
            className={`${
              detailsOpen ? 'grid' : 'hidden'
            } grid-cols-1 gap-2.5 md:col-span-8 md:grid md:grid-cols-8 md:gap-3`}
          >
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => onSlugChange(e.target.value)}
                placeholder="url-slug"
                className="min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 md:col-span-4 md:grid-cols-4 md:gap-3">
              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                  Category
                </label>
                <LuminaDropdown
                  ariaLabel="Post category"
                  value={categoryId}
                  onChange={onCategoryChange}
                  fullWidth
                  size="sm"
                  options={categories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                    description: cat.description || undefined,
                  }))}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                  Status
                </label>
                <LuminaDropdown<DocStatus>
                  ariaLabel="Post status"
                  value={status}
                  onChange={onStatusChange}
                  fullWidth
                  size="sm"
                  searchable={false}
                  options={[
                    { value: 'published', label: 'Published', swatch: '#34d399', description: 'Visible to everyone' },
                    { value: 'draft', label: 'Draft', swatch: '#fbbf24', description: 'Admin-only preview' },
                    { value: 'archived', label: 'Archived', swatch: '#6a7276', description: 'Kept for reference' },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 md:col-span-2 md:gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                  Order
                </label>
                <input
                  type="number"
                  value={order}
                  onChange={(e) => onOrderChange(Number(e.target.value))}
                  className="tabular-nums min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-2 text-base text-[var(--text)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-xs"
                />
              </div>
              <div className="flex flex-col justify-end pb-1.5 md:pb-1">
                <ToggleSwitch
                  checked={featured}
                  label="Featured"
                  onChange={onFeaturedChange}
                />
              </div>
            </div>
          </div>

          <div
            className={`${
              detailsOpen ? 'grid' : 'hidden'
            } grid-cols-1 gap-2.5 md:col-span-12 md:grid md:grid-cols-12 md:gap-3`}
          >
            <div className="md:col-span-5">
              <input
                type="text"
                value={excerpt}
                onChange={(e) => onExcerptChange(e.target.value)}
                placeholder="Short summary shown in index and search results..."
                className="min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-xs"
              />
            </div>

            <div className="md:col-span-3">
              <input
                type="text"
                value={tagsText}
                onChange={(e) => onTagsChange(e.target.value)}
                placeholder="Tags (rust, tauri, docs)"
                className="min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-xs"
              />
            </div>

            <div className="md:col-span-4">
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => onRevisionNoteChange(e.target.value)}
                placeholder="Optional change note (e.g. Updated install commands)"
                className="min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none md:min-h-0 md:py-1.5 md:text-xs"
              />
            </div>
          </div>
        </div>

        {error && (
          <p className="pt-1 text-xs font-medium text-rose-500 dark:text-rose-400">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
