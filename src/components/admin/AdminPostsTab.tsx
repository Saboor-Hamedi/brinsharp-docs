import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  computeWordCount,
  exportSinglePostAsMarkdown,
  formatDateShort,
} from '../../lib/exporters';
import { DocCategory, DocPost, DocStatus } from '../../types/docs';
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

interface AdminPostsTabProps {
  posts: DocPost[];
  categories: DocCategory[];
  onNewPost: () => void;
  onEditPost: (post: DocPost) => void;
  onDuplicatePost: (post: DocPost) => void;
  onRequestDelete: (post: DocPost) => void;
  onStatusChange: (postId: string, status: DocStatus) => void;
  onViewPost: (postId: string) => void;
  onNotify: (message: string) => void;
}

export function AdminPostsTab({
  posts,
  categories,
  onNewPost,
  onEditPost,
  onDuplicatePost,
  onRequestDelete,
  onStatusChange,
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

  const stats = useMemo(() => {
    const published = posts.filter((p) => p.status === 'published').length;
    const drafts = posts.filter((p) => p.status === 'draft').length;
    const totalWords = posts.reduce((acc, p) => acc + computeWordCount(p.content), 0);
    return { total: posts.length, published, drafts, totalWords };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'words') return computeWordCount(b.content) - computeWordCount(a.content);
      return a.order - b.order;
    });
  }, [posts, search, statusFilter, categoryFilter, sortBy]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 divide-y divide-[var(--line)] border-y border-[var(--line)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Total Posts', value: stats.total },
          { label: 'Published', value: stats.published },
          { label: 'Drafts', value: stats.drafts },
          { label: 'Total Words', value: stats.totalWords.toLocaleString() },
        ].map((stat) => (
          <div key={stat.label} className="px-4 py-4 first:pl-0 sm:px-5">
            <p className="text-xs font-medium text-[var(--subtle)]">{stat.label}</p>
            <p className="tabular-nums mt-1 font-display text-2xl font-semibold text-[var(--text)]">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts..."
              className="w-56 rounded-lg border border-[var(--line)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <LuminaDropdown
            ariaLabel="Filter by category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            size="sm"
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

        <div className="inline-flex items-center gap-0.5 self-start rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1">
          {(['all', 'published', 'draft', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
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

      <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--soft)]/70 text-xs font-semibold text-[var(--muted)]">
              <th className="w-12 px-4 py-2.5">#</th>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Words</th>
              <th className="px-4 py-2.5 text-right">Updated</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {filteredPosts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[var(--subtle)]">
                  No posts match your current filters.
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={onNewPost}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Create Post</span>
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredPosts.map((post) => {
                const catName = catMap.get(post.categoryId) ?? 'General';
                const wordCount = computeWordCount(post.content);
                return (
                  <tr
                    key={post.id}
                    className="transition-colors hover:bg-[var(--soft)]/60"
                  >
                    <td className="tabular-nums px-4 py-3 font-mono text-xs text-[var(--subtle)]">
                      {String(post.order).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="text-left font-medium text-[var(--text)] transition-colors hover:text-[var(--signal)]"
                      >
                        {post.title}
                      </button>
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
                        options={[
                          { value: 'published', label: STATUS_LABEL.published, swatch: '#47c99f' },
                          { value: 'draft', label: STATUS_LABEL.draft, swatch: '#fbbf24' },
                          { value: 'archived', label: STATUS_LABEL.archived, swatch: '#6e7d96' },
                        ]}
                      />
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[var(--muted)]">
                      {wordCount}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-right text-xs text-[var(--subtle)]">
                      {formatDateShort(post.updatedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewPost(post.id)}
                          title="View in Docs"
                          aria-label={`View ${post.title}`}
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditPost(post)}
                          title="Edit post"
                          aria-label={`Edit ${post.title}`}
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicatePost(post)}
                          title="Duplicate post"
                          aria-label={`Duplicate ${post.title}`}
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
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
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(post)}
                          title="Delete post"
                          aria-label={`Delete ${post.title}`}
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-red-500/10 hover:text-red-500 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
