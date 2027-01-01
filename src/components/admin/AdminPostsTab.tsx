import { memo, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Edit3,
  Eye,
  GripVertical,
  Plus,
  RotateCcw,
  Search,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  computeWordCount,
  exportSinglePostAsMarkdown,
  formatDateShort,
} from '../../lib/exporters';
import { DocCategory, DocFeedback, DocPost, DocStatus } from '../../types/docs';
import { LuminaDropdown } from '../LuminaDropdown';

const STATUS_LABEL: Record<DocStatus, string> = {
  published: 'Published',
  draft: 'Draft',
  archived: 'Archived',
};

const STATUS_COLOR: Record<DocStatus, string> = {
  published: 'text-emerald-700 dark:text-emerald-400',
  draft: 'text-amber-700 dark:text-amber-400',
  archived: 'text-[var(--subtle)]',
};

const STATUS_OPTIONS = [
  { value: 'published' as DocStatus, label: STATUS_LABEL.published, swatch: '#47c99f' },
  { value: 'draft' as DocStatus, label: STATUS_LABEL.draft, swatch: '#fbbf24' },
  { value: 'archived' as DocStatus, label: STATUS_LABEL.archived, swatch: '#6e7d96' },
];

interface AdminPostsTabProps {
  posts: DocPost[];
  categories: DocCategory[];
  feedbackMap: Record<string, DocFeedback>;
  onNewPost: () => void;
  onEditPost: (post: DocPost) => void;
  onDuplicatePost: (post: DocPost) => void;
  onRequestDelete: (post: DocPost) => void;
  onStatusChange: (postId: string, status: DocStatus) => void;
  onToggleFeatured: (postId: string, featured: boolean) => void;
  onReorderPosts: (updates: Array<{ id: string; order: number; categoryId?: string }>) => void;
  onUpdateCategories: (categories: DocCategory[]) => void;
  onViewPost: (postId: string) => void;
  onNotify: (message: string) => void;
}

export const AdminPostsTab = memo(function AdminPostsTab({
  posts,
  categories,
  feedbackMap,
  onNewPost,
  onEditPost,
  onDuplicatePost,
  onRequestDelete,
  onStatusChange,
  onToggleFeatured,
  onReorderPosts,
  onUpdateCategories,
  onViewPost,
  onNotify,
}: AdminPostsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'order' | 'updated' | 'title' | 'words'>('order');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [draggedCatId, setDraggedCatId] = useState<string | null>(null);
  const [dragOverCatId, setDragOverCatId] = useState<string | null>(null);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  // Precompute word counts & category labels once per dataset change
  const enrichedPosts = useMemo(
    () =>
      posts.map((post) => {
        const fb = feedbackMap[post.id] ?? { helpful: 0, notHelpful: 0 };
        return {
          post,
          catName: catMap.get(post.categoryId) ?? 'General',
          wordCount: computeWordCount(post.content),
          helpful: fb.helpful,
          notHelpful: fb.notHelpful,
        };
      }),
    [posts, catMap, feedbackMap]
  );

  const stats = useMemo(() => {
    let published = 0;
    let drafts = 0;
    let totalWords = 0;
    let helpfulVotes = 0;
    for (const item of enrichedPosts) {
      if (item.post.status === 'published') published += 1;
      else if (item.post.status === 'draft') drafts += 1;
      totalWords += item.wordCount;
      helpfulVotes += item.helpful;
    }
    return { total: enrichedPosts.length, published, drafts, totalWords, helpfulVotes };
  }, [enrichedPosts]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedPosts.filter(({ post }) => {
      if (statusFilter !== 'all' && post.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && post.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'updated') return b.post.updatedAt.localeCompare(a.post.updatedAt);
      if (sortBy === 'title') return a.post.title.localeCompare(b.post.title);
      if (sortBy === 'words') return b.wordCount - a.wordCount;
      return a.post.order - b.post.order;
    });
  }, [enrichedPosts, search, statusFilter, categoryFilter, sortBy]);

  const hasFilters = search.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  const canReorder = sortBy === 'order' && !hasFilters;

  const autoScrollOnDrag = (clientY: number) => {
    const edge = 120;
    const speed = 18;
    if (clientY < edge) {
      window.scrollBy({ top: -speed, behavior: 'auto' });
    } else if (window.innerHeight - clientY < edge) {
      window.scrollBy({ top: speed, behavior: 'auto' });
    }
  };

  const commitReorder = (sourceId: string, targetId: string) => {
    if (!canReorder || sourceId === targetId) return;
    const sorted = [...posts].sort((a, b) => a.order - b.order);
    const fromIdx = sorted.findIndex((p) => p.id === sourceId);
    const toIdx = sorted.findIndex((p) => p.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const targetCategoryId = sorted[toIdx].categoryId;
    const [moved] = sorted.splice(fromIdx, 1);
    sorted.splice(toIdx, 0, { ...moved, categoryId: targetCategoryId });
    onReorderPosts(
      sorted.map((p, idx) => ({
        id: p.id,
        order: idx + 1,
        categoryId: p.categoryId,
      }))
    );
  };

  const moveByDelta = (postId: string, delta: -1 | 1) => {
    if (!canReorder) return;
    const sorted = [...posts].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((p) => p.id === postId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return;
    const targetCategoryId = sorted[nextIdx].categoryId;
    const [moved] = sorted.splice(idx, 1);
    sorted.splice(nextIdx, 0, { ...moved, categoryId: targetCategoryId });
    onReorderPosts(
      sorted.map((p, i) => ({
        id: p.id,
        order: i + 1,
        categoryId: p.categoryId,
      }))
    );
  };

  const changePostCategory = (postId: string, nextCategoryId: string) => {
    const sorted = [...posts].sort((a, b) => a.order - b.order);
    onReorderPosts(
      sorted.map((p, i) => ({
        id: p.id,
        order: i + 1,
        categoryId: p.id === postId ? nextCategoryId : p.categoryId,
      }))
    );
  };

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories]
  );

  const handleAddSection = () => {
    const trimmed = newSectionName.trim();
    if (trimmed.length < 2) return;
    const id = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    if (!id || categories.some((c) => c.id === id)) {
      onNotify('A section with that name already exists.');
      return;
    }
    const maxOrder = categories.reduce((m, c) => Math.max(m, c.order), 0);
    onUpdateCategories([
      ...sortedCategories,
      { id, name: trimmed.slice(0, 60), description: '', order: maxOrder + 1 },
    ]);
    setNewSectionName('');
    onNotify(`Created section "${trimmed}".`);
  };

  const handleRenameSection = (catId: string) => {
    const trimmed = editingCatName.trim();
    if (trimmed.length < 2) {
      setEditingCatId(null);
      return;
    }
    onUpdateCategories(
      sortedCategories.map((c) => (c.id === catId ? { ...c, name: trimmed.slice(0, 60) } : c))
    );
    setEditingCatId(null);
    onNotify(`Renamed section to "${trimmed}".`);
  };

  const handleMoveSection = (catId: string, delta: -1 | 1) => {
    const list = [...sortedCategories];
    const idx = list.findIndex((c) => c.id === catId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(nextIdx, 0, item);
    onUpdateCategories(list.map((c, i) => ({ ...c, order: i + 1 })));
  };

  const handleDropSection = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const list = [...sortedCategories];
    const fromIdx = list.findIndex((c) => c.id === sourceId);
    const toIdx = list.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    onUpdateCategories(list.map((c, i) => ({ ...c, order: i + 1 })));
  };

  const handleDeleteSection = (catId: string, catName: string) => {
    if (posts.some((p) => p.categoryId === catId)) {
      onNotify(`Move posts out of "${catName}" before deleting it.`);
      return;
    }
    const remaining = sortedCategories
      .filter((c) => c.id !== catId)
      .map((c, i) => ({ ...c, order: i + 1 }));
    onUpdateCategories(remaining);
    onNotify(`Deleted section "${catName}".`);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Compact clickable hairline KPI strip */}
      <div className="grid grid-cols-2 border-y border-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-[var(--line)]">
        {[
          { label: 'Total', value: stats.total, target: 'all' as const },
          { label: 'Published', value: stats.published, target: 'published' as const },
          { label: 'Drafts', value: stats.drafts, target: 'draft' as const },
          { label: 'Words', value: stats.totalWords.toLocaleString(), target: null },
        ].map((stat, idx) => {
          const mobileBorders = [
            idx >= 2 ? 'border-t border-[var(--line)] sm:border-t-0' : '',
            idx % 2 === 1 ? 'border-l border-[var(--line)] sm:border-l-0 pl-4 sm:px-5' : 'pr-4 sm:px-5',
            idx === 0 ? 'sm:pl-0' : '',
            idx === 3 ? 'sm:pr-0' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const isActive = stat.target !== null && statusFilter === stat.target;
          if (stat.target === null) {
            return (
              <div key={stat.label} className={`py-3 sm:py-3.5 ${mobileBorders}`}>
                <p className="text-[11px] font-medium text-[var(--subtle)]">{stat.label}</p>
                <p className="tabular-nums mt-0.5 font-display text-xl font-semibold text-[var(--text)]">
                  {stat.value}
                </p>
              </div>
            );
          }
          return (
            <button
              key={stat.label}
              type="button"
              onClick={() => setStatusFilter(stat.target)}
              className={`lumina-focus-ring cursor-pointer py-3 text-left transition-colors sm:py-3.5 ${mobileBorders}`}
            >
              <p className={`text-[11px] font-medium ${isActive ? 'text-[var(--signal)]' : 'text-[var(--subtle)]'}`}>
                {stat.label}
              </p>
              <p className={`tabular-nums mt-0.5 font-display text-xl font-semibold ${isActive ? 'text-[var(--signal)]' : 'text-[var(--text)]'}`}>
                {stat.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter & Sort Bar (consistent h-9 across all controls) */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts..."
              className="lumina-focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <LuminaDropdown
              ariaLabel="Filter by category"
              value={categoryFilter}
              onChange={setCategoryFilter}
              size="sm"
              className="w-full sm:w-auto"
              menuWidth={210}
              options={[
                { value: 'all', label: 'All Categories' },
                ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
              ]}
            />

            <LuminaDropdown<'order' | 'updated' | 'title' | 'words'>
              ariaLabel="Sort posts"
              value={sortBy}
              onChange={setSortBy}
              size="sm"
              className="w-full sm:w-auto"
              searchable={false}
              menuWidth={190}
              options={[
                { value: 'order', label: 'Sort: Order' },
                { value: 'updated', label: 'Sort: Updated' },
                { value: 'title', label: 'Sort: Title' },
                { value: 'words', label: 'Sort: Words' },
              ]}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {hasFilters && (
            <span className="hidden tabular-nums text-xs text-[var(--subtle)] sm:inline">
              {filteredRows.length}/{posts.length}
            </span>
          )}
          <button
            type="button"
            onClick={() => setSectionsOpen((v) => !v)}
            className={`lumina-focus-ring inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              sectionsOpen
                ? 'border-[var(--signal)]/50 bg-[var(--signal-soft)] text-[var(--signal)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--text)]'
            }`}
          >
            <span>Sections ({categories.length})</span>
          </button>
          <div className="grid h-9 w-full grid-cols-4 items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-0.5 sm:inline-flex sm:w-auto">
            {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`lumina-focus-ring inline-flex h-full cursor-pointer items-center justify-center rounded-md px-2.5 text-[11.5px] font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dynamic Sections / Categories Manager */}
      {sectionsOpen && (
        <div className="soothing-card rounded-xl p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Documentation Sections
              </h3>
              <p className="mt-0.5 text-[11.5px] text-[var(--subtle)]">
                Create, rename, or reorder sidebar sections. Custom sections are preserved during GitHub sync.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSection();
                  }
                }}
                placeholder="New section name..."
                className="lumina-focus-ring h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] sm:w-48"
              />
              <button
                type="button"
                disabled={newSectionName.trim().length < 2}
                onClick={handleAddSection}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[var(--signal)] px-3 text-xs font-semibold text-white hover:bg-[var(--signal-hot)] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="mt-3 divide-y divide-[var(--line)] rounded-lg border border-[var(--line)] bg-[var(--page)]/50">
            {sortedCategories.map((cat, idx) => {
              const count = posts.filter((p) => p.categoryId === cat.id).length;
              const isEditing = editingCatId === cat.id;
              const isDraggingCat = draggedCatId === cat.id;
              const isDragOverCat = dragOverCatId === cat.id && draggedCatId !== cat.id;
              return (
                <div
                  key={cat.id}
                  draggable={!isEditing}
                  onDragStart={(e) => {
                    if (isEditing) return;
                    setDraggedCatId(cat.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', cat.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedCatId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverCatId !== cat.id) setDragOverCatId(cat.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCatId === cat.id) setDragOverCatId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const srcId = draggedCatId ?? e.dataTransfer.getData('text/plain');
                    setDraggedCatId(null);
                    setDragOverCatId(null);
                    if (srcId) handleDropSection(srcId, cat.id);
                  }}
                  onDragEnd={() => {
                    setDraggedCatId(null);
                    setDragOverCatId(null);
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
                    isDraggingCat ? 'opacity-45' : ''
                  } ${isDragOverCat ? 'shadow-[inset_0_2px_0_var(--signal)]' : ''}`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <GripVertical
                      aria-label={`Drag to reorder ${cat.name}`}
                      className="h-3.5 w-3.5 shrink-0 cursor-grab text-[var(--subtle)] opacity-60 hover:opacity-100 active:cursor-grabbing"
                    />
                    <span className="font-mono text-[11px] text-[var(--subtle)]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSection(cat.id);
                          else if (e.key === 'Escape') setEditingCatId(null);
                        }}
                        onBlur={() => handleRenameSection(cat.id)}
                        autoFocus
                        className="h-7 rounded-md border border-[var(--signal)] bg-[var(--surface)] px-2 text-xs text-[var(--text)] focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditingCatName(cat.name);
                        }}
                        title="Click to rename"
                        className="cursor-pointer truncate text-xs font-medium text-[var(--text)] hover:text-[var(--signal)]"
                      >
                        {cat.name}
                      </button>
                    )}
                    <span className="shrink-0 font-mono text-[10.5px] text-[var(--subtle)]">
                      {count} {count === 1 ? 'post' : 'posts'}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSection(cat.id, -1)}
                      aria-label={`Move ${cat.name} up`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--signal)] disabled:opacity-25"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedCategories.length - 1}
                      onClick={() => handleMoveSection(cat.id, 1)}
                      aria-label={`Move ${cat.name} down`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--signal)] disabled:opacity-25"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setEditingCatName(cat.name);
                      }}
                      aria-label={`Rename ${cat.name}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={count > 0}
                      onClick={() => handleDeleteSection(cat.id, cat.name)}
                      title={count > 0 ? 'Move posts out before deleting' : `Delete ${cat.name}`}
                      aria-label={`Delete ${cat.name}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500 disabled:opacity-25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {filteredRows.length === 0 ? (
        <div className="soothing-card rounded-2xl px-6 py-14 text-center">
          <p className="text-sm text-[var(--muted)]">No posts match your current filters.</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="lumina-focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3.5 text-xs font-medium text-[var(--text)] hover:border-[var(--line-strong)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNewPost}
              className="lumina-focus-ring inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Post</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile & Touch Card List (reorder, change section, edit cleanly) */}
          <div className="space-y-2.5 md:hidden">
            {filteredRows.map(({ post, wordCount, helpful }, rowIdx) => (
              <div key={post.id} className="soothing-card rounded-xl p-3.5">
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onEditPost(post)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--text)]">
                      <span className="mr-1.5 font-mono text-[11px] font-medium text-[var(--subtle)]">
                        {String(post.order).padStart(2, '0')}
                      </span>
                      {post.featured && (
                        <Star
                          aria-label="Featured post"
                          className="mr-1 inline-block h-3.5 w-3.5 -translate-y-[1px] fill-amber-400 text-amber-400"
                        />
                      )}
                      {post.title}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--subtle)]">
                      {wordCount} words · {formatDateShort(post.updatedAt)}
                      {helpful > 0 ? ` · ${helpful} helpful` : ''}
                    </p>
                  </button>
                  <LuminaDropdown<DocStatus>
                    ariaLabel={`Change status for ${post.title}`}
                    value={post.status}
                    onChange={(val) => onStatusChange(post.id, val)}
                    variant="inline"
                    size="xs"
                    searchable={false}
                    menuWidth={160}
                    className={`shrink-0 ${STATUS_COLOR[post.status]}`}
                    options={STATUS_OPTIONS}
                  />
                </div>

                {/* Touch-friendly Section picker + Actions row */}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
                  <div className="min-w-0 flex-1">
                    <LuminaDropdown
                      ariaLabel={`Change section for ${post.title}`}
                      value={post.categoryId}
                      onChange={(val) => changePostCategory(post.id, val)}
                      variant="inline"
                      size="xs"
                      searchable={false}
                      menuWidth={190}
                      options={categories.map((cat) => ({ value: cat.id, label: cat.name }))}
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    {canReorder && (
                      <>
                        <button
                          type="button"
                          disabled={rowIdx === 0}
                          onClick={() => moveByDelta(post.id, -1)}
                          aria-label={`Move ${post.title} up`}
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] active:bg-[var(--soft)] disabled:opacity-25"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={rowIdx === filteredRows.length - 1}
                          onClick={() => moveByDelta(post.id, 1)}
                          aria-label={`Move ${post.title} down`}
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] active:bg-[var(--soft)] disabled:opacity-25"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewPost(post.id)}
                      aria-label={`View ${post.title}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] active:bg-[var(--soft)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditPost(post)}
                      aria-label={`Edit ${post.title}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--signal)] active:bg-[var(--signal-soft)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(post)}
                      aria-label={`Delete ${post.title}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] active:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop High-Density Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] md:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--soft)]/60 text-xs font-semibold text-[var(--muted)]">
                  <th className="w-24 px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Helpful</th>
                  <th className="px-4 py-2.5 text-right">Words</th>
                  <th className="px-4 py-2.5 text-right">Updated</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredRows.map(({ post, catName, wordCount, helpful, notHelpful }, rowIdx) => {
                  const isDragging = draggedId === post.id;
                  const isDragOver = dragOverId === post.id && draggedId !== post.id;
                  return (
                  <tr
                    key={post.id}
                    draggable={canReorder}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      setDraggedId(post.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', post.id);
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || !draggedId) return;
                      e.preventDefault();
                      autoScrollOnDrag(e.clientY);
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverId !== post.id) setDragOverId(post.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === post.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      const srcId = draggedId ?? e.dataTransfer.getData('text/plain');
                      setDraggedId(null);
                      setDragOverId(null);
                      if (srcId) commitReorder(srcId, post.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`transition-colors hover:bg-[var(--soft)]/50 ${
                      isDragging ? 'opacity-45' : ''
                    } ${isDragOver ? 'shadow-[inset_0_2px_0_var(--signal)]' : ''}`}
                  >
                    <td className="tabular-nums px-4 py-3 font-mono text-xs text-[var(--subtle)]">
                      <div className="flex items-center gap-1.5">
                        {canReorder && (
                          <GripVertical
                            aria-label={`Drag to reorder ${post.title}`}
                            className="h-3.5 w-3.5 shrink-0 cursor-grab text-[var(--subtle)] opacity-60 hover:opacity-100 active:cursor-grabbing"
                          />
                        )}
                        <span>{String(post.order).padStart(2, '0')}</span>
                        {canReorder && (
                          <div className="ml-0.5 flex flex-col">
                            <button
                              type="button"
                              disabled={rowIdx === 0}
                              onClick={() => moveByDelta(post.id, -1)}
                              aria-label={`Move ${post.title} up`}
                              className="cursor-pointer rounded p-0.5 text-[var(--subtle)] hover:text-[var(--signal)] disabled:opacity-25"
                            >
                              <ArrowUp className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              disabled={rowIdx === filteredRows.length - 1}
                              onClick={() => moveByDelta(post.id, 1)}
                              aria-label={`Move ${post.title} down`}
                              className="cursor-pointer rounded p-0.5 text-[var(--subtle)] hover:text-[var(--signal)] disabled:opacity-25"
                            >
                              <ArrowDown className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditPost(post)}
                          className="lumina-focus-ring rounded text-left font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                        >
                          {post.title}
                        </button>
                        {post.featured && (
                          <Star
                            aria-label="Featured post"
                            className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--subtle)]">
                        /{post.slug}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[var(--muted)]">
                      <LuminaDropdown
                        ariaLabel={`Change section for ${post.title}`}
                        value={post.categoryId}
                        onChange={(val) => changePostCategory(post.id, val)}
                        variant="inline"
                        size="xs"
                        searchable={false}
                        menuWidth={190}
                        options={categories.map((cat) => ({ value: cat.id, label: cat.name }))}
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <LuminaDropdown<DocStatus>
                        ariaLabel={`Change status for ${post.title}`}
                        value={post.status}
                        onChange={(val) => onStatusChange(post.id, val)}
                        variant="inline"
                        size="xs"
                        searchable={false}
                        menuWidth={168}
                        className={STATUS_COLOR[post.status]}
                        options={STATUS_OPTIONS}
                      />
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[var(--subtle)]">
                      {helpful > 0 || notHelpful > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[var(--signal)]">
                          <ThumbsUp className="h-3 w-3" />
                          <span>{helpful}</span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[var(--muted)]">
                      {wordCount}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-right text-xs text-[var(--subtle)]">
                      {formatDateShort(post.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-pressed={post.featured}
                          onClick={() => onToggleFeatured(post.id, !post.featured)}
                          title={post.featured ? 'Remove from featured' : 'Mark as featured'}
                          aria-label={post.featured ? `Unfeature ${post.title}` : `Feature ${post.title}`}
                          className={`rounded-md p-1.5 transition-colors ${
                            post.featured
                              ? 'text-amber-500 hover:bg-amber-500/10'
                              : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-amber-500'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${post.featured ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewPost(post.id)}
                          title="View in Docs"
                          aria-label={`View ${post.title}`}
                          className="rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditPost(post)}
                          title="Edit post"
                          aria-label={`Edit ${post.title}`}
                          className="rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicatePost(post)}
                          title="Duplicate post"
                          aria-label={`Duplicate ${post.title}`}
                          className="rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportSinglePostAsMarkdown(post, catName);
                            onNotify(`Downloaded "${post.slug}.md".`);
                          }}
                          title="Export Markdown"
                          aria-label={`Export ${post.title} as Markdown`}
                          className="rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(post)}
                          title="Delete post"
                          aria-label={`Delete ${post.title}`}
                          className="rounded-md p-1.5 text-[var(--muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
});
