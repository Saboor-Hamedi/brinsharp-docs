import { memo, useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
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
  onViewPost,
  onNotify,
}: AdminPostsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'order' | 'updated' | 'title' | 'words'>('order');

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
          { label: 'Total Posts', value: stats.total, target: 'all' as const },
          { label: 'Published', value: stats.published, target: 'published' as const },
          { label: 'Drafts', value: stats.drafts, target: 'draft' as const },
          { label: 'Total Words', value: stats.totalWords.toLocaleString(), target: null },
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
              <div key={stat.label} className={`py-3.5 sm:py-4 ${mobileBorders}`}>
                <p className="text-xs font-medium text-[var(--subtle)]">{stat.label}</p>
                <p className="tabular-nums mt-1 font-display text-2xl font-semibold text-[var(--text)]">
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
              className={`lumina-focus-ring py-3.5 text-left transition-colors hover:text-[var(--signal)] sm:py-4 ${mobileBorders}`}
            >
              <p className={`text-xs font-medium ${isActive ? 'text-[var(--signal)]' : 'text-[var(--subtle)]'}`}>
                {stat.label}
              </p>
              <p className="tabular-nums mt-1 font-display text-2xl font-semibold text-[var(--text)]">
                {stat.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter & Sort Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)] sm:h-3.5 sm:w-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, slug, tag..."
              className="lumina-focus-ring min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] py-2 pl-9 pr-3 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] sm:min-h-0 sm:py-1.5 sm:pl-8 sm:text-xs"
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
                { value: 'updated', label: 'Sort: Last Updated' },
                { value: 'title', label: 'Sort: Title' },
                { value: 'words', label: 'Sort: Word Count' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
          {hasFilters && (
            <span className="tabular-nums text-xs text-[var(--subtle)]">
              {filteredRows.length} of {posts.length} posts
            </span>
          )}
          <div className="grid w-full grid-cols-4 items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:inline-flex sm:w-auto">
            {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`lumina-focus-ring min-h-[36px] rounded-md px-2 py-1.5 text-center text-xs font-medium capitalize transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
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

      {/* Empty State */}
      {filteredRows.length === 0 ? (
        <div className="soothing-card rounded-2xl px-6 py-14 text-center">
          <p className="text-sm text-[var(--muted)]">No posts match your current filters.</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="lumina-focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-4 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--line-strong)] sm:min-h-0 sm:px-3.5 sm:py-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNewPost}
              className="lumina-focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)] sm:min-h-0 sm:px-3.5 sm:py-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Post</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Card List (zero horizontal table scrolling on phones) */}
          <div className="space-y-3 md:hidden">
            {filteredRows.map(({ post, catName, wordCount, helpful }) => (
              <div key={post.id} className="soothing-card rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onEditPost(post)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--text)]">
                      {post.featured && (
                        <Star
                          aria-label="Featured post"
                          className="mr-1.5 inline-block h-3.5 w-3.5 -translate-y-[1px] fill-amber-400 text-amber-400"
                        />
                      )}
                      {post.title}
                    </p>
                    <p className="mt-1 text-xs text-[var(--subtle)]">
                      {catName} · {wordCount} words · {formatDateShort(post.updatedAt)}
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
                <div className="mt-3 grid grid-cols-6 gap-1 border-t border-[var(--line)] pt-2.5">
                  <button
                    type="button"
                    aria-pressed={post.featured}
                    aria-label={post.featured ? `Unfeature ${post.title}` : `Feature ${post.title}`}
                    onClick={() => onToggleFeatured(post.id, !post.featured)}
                    className={`grid min-h-[42px] place-items-center rounded-lg transition-colors ${
                      post.featured
                        ? 'bg-amber-500/10 text-amber-500'
                        : 'text-[var(--subtle)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${post.featured ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewPost(post.id)}
                    aria-label={`View ${post.title}`}
                    className="grid min-h-[42px] place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditPost(post)}
                    aria-label={`Edit ${post.title}`}
                    className="grid min-h-[42px] place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePost(post)}
                    aria-label={`Duplicate ${post.title}`}
                    className="grid min-h-[42px] place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportSinglePostAsMarkdown(post, catName);
                      onNotify(`Downloaded "${post.slug}.md".`);
                    }}
                    aria-label={`Export ${post.title}`}
                    className="grid min-h-[42px] place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(post)}
                    aria-label={`Delete ${post.title}`}
                    className="grid min-h-[42px] place-items-center rounded-lg text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop High-Density Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] md:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--soft)]/60 text-xs font-semibold text-[var(--muted)]">
                  <th className="w-12 px-4 py-2.5">#</th>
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
                {filteredRows.map(({ post, catName, wordCount, helpful, notHelpful }) => (
                  <tr key={post.id} className="transition-colors hover:bg-[var(--soft)]/50">
                    <td className="tabular-nums px-4 py-3 font-mono text-xs text-[var(--subtle)]">
                      {String(post.order).padStart(2, '0')}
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
                      {catName}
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
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
});
