import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  XCircle,
} from 'lucide-react';
import { docsClient } from '../../lib/docsApi';
import { formatDateShort } from '../../lib/exporters';
import type {
  DocCategory,
  DocFeedback,
  DocFeedbackSuggestion,
  DocPost,
  FeedbackSuggestionStatus,
} from '../../types/docs';

interface AdminFeedbackTabProps {
  posts: DocPost[];
  categories: DocCategory[];
  feedbackMap: Record<string, DocFeedback>;
  onViewPost: (postId: string) => void;
  onEditPost: (post: DocPost) => void;
  onNotify: (message: string) => void;
}

type SortKey = 'dislikes' | 'lowest' | 'likes' | 'total';
type SuggestionFilter = 'all' | FeedbackSuggestionStatus;

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const AdminFeedbackTab = memo(function AdminFeedbackTab({
  posts,
  categories,
  feedbackMap,
  onViewPost,
  onEditPost,
  onNotify,
}: AdminFeedbackTabProps) {
  const [suggestions, setSuggestions] = useState<DocFeedbackSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);
  const [sugError, setSugError] = useState<string | null>(null);
  const [sugFilter, setSugFilter] = useState<SuggestionFilter>('all');
  const [sugSearch, setSugSearch] = useState('');
  const [articleSort, setArticleSort] = useState<SortKey>('dislikes');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadSuggestions = useCallback(async () => {
    setLoadingSuggestions(true);
    setSugError(null);
    const res = await docsClient.listFeedbackSuggestions();
    setLoadingSuggestions(false);
    if (!res.ok || !res.data) {
      setSugError(res.error ?? 'Could not load reader suggestions.');
      return;
    }
    setSuggestions(res.data.suggestions);
  }, []);

  useEffect(() => {
    void loadSuggestions();
  }, [loadSuggestions]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const postMap = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);

  const sugCountsByPost = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of suggestions) {
      map.set(s.postId, (map.get(s.postId) ?? 0) + 1);
    }
    return map;
  }, [suggestions]);

  const analytics = useMemo(() => {
    let totalLikes = 0;
    let totalDislikes = 0;
    const rows = posts.map((post) => {
      const fb = feedbackMap[post.id] ?? { helpful: 0, notHelpful: 0 };
      const total = fb.helpful + fb.notHelpful;
      const rate = total > 0 ? Math.round((fb.helpful / total) * 100) : null;
      totalLikes += fb.helpful;
      totalDislikes += fb.notHelpful;
      return {
        post,
        catName: catMap.get(post.categoryId) ?? 'General',
        likes: fb.helpful,
        dislikes: fb.notHelpful,
        total,
        rate,
        suggestionsCount: sugCountsByPost.get(post.id) ?? 0,
      };
    });

    const catStatsMap = new Map<
      string,
      { id: string; name: string; likes: number; dislikes: number; total: number; docs: number }
    >();
    for (const c of categories) {
      catStatsMap.set(c.id, { id: c.id, name: c.name, likes: 0, dislikes: 0, total: 0, docs: 0 });
    }
    for (const r of rows) {
      const bucket = catStatsMap.get(r.post.categoryId) ?? {
        id: r.post.categoryId,
        name: r.catName,
        likes: 0,
        dislikes: 0,
        total: 0,
        docs: 0,
      };
      bucket.likes += r.likes;
      bucket.dislikes += r.dislikes;
      bucket.total += r.total;
      bucket.docs += 1;
      catStatsMap.set(r.post.categoryId, bucket);
    }

    const totalVotes = totalLikes + totalDislikes;
    const approvalRate = totalVotes > 0 ? Math.round((totalLikes / totalVotes) * 100) : null;
    const votedArticles = rows.filter((r) => r.total > 0).length;
    const openSuggestions = suggestions.filter((s) => s.status === 'open').length;

    return {
      totalLikes,
      totalDislikes,
      totalVotes,
      approvalRate,
      votedArticles,
      openSuggestions,
      rows,
      categoryStats: Array.from(catStatsMap.values()).sort((a, b) => b.dislikes - a.dislikes || b.total - a.total),
    };
  }, [posts, categories, feedbackMap, catMap, suggestions, sugCountsByPost]);

  const rankedArticles = useMemo(() => {
    const filtered = analytics.rows.filter((r) => {
      if (categoryFilter !== 'all' && r.post.categoryId !== categoryFilter) return false;
      return r.total > 0 || r.suggestionsCount > 0;
    });
    return [...filtered].sort((a, b) => {
      if (articleSort === 'dislikes') return b.dislikes - a.dislikes || b.suggestionsCount - a.suggestionsCount || b.total - a.total;
      if (articleSort === 'lowest') return (a.rate ?? 101) - (b.rate ?? 101) || b.dislikes - a.dislikes;
      if (articleSort === 'likes') return b.likes - a.likes || b.total - a.total;
      return b.total - a.total || b.dislikes - a.dislikes;
    });
  }, [analytics.rows, categoryFilter, articleSort]);

  const filteredSuggestions = useMemo(() => {
    const q = sugSearch.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (sugFilter !== 'all' && s.status !== sugFilter) return false;
      if (!q) return true;
      return (
        s.suggestion.toLowerCase().includes(q) ||
        s.postTitle.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q)
      );
    });
  }, [suggestions, sugFilter, sugSearch]);

  const handleStatusChange = async (id: string, nextStatus: FeedbackSuggestionStatus) => {
    setBusyId(id);
    const res = await docsClient.updateFeedbackSuggestionStatus(id, nextStatus);
    setBusyId(null);
    if (!res.ok) {
      onNotify(res.error ?? 'Could not update suggestion status.');
      return;
    }
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    onNotify(`Marked suggestion as ${nextStatus}.`);
  };

  const handleDeleteSuggestion = async (id: string) => {
    setBusyId(id);
    const res = await docsClient.deleteFeedbackSuggestion(id);
    setBusyId(null);
    if (!res.ok) {
      onNotify(res.error ?? 'Could not delete suggestion.');
      return;
    }
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
    onNotify('Deleted reader suggestion.');
  };

  const handleExportCsv = () => {
    const header = ['Date', 'Status', 'Article', 'Category', 'Author', 'Suggestion'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...filteredSuggestions.map((s) =>
        [
          formatDateShort(s.createdAt),
          s.status,
          s.postTitle,
          catMap.get(s.categoryId) ?? s.categoryId,
          s.authorName,
          s.suggestion,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brinsharp-feedback-suggestions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredSuggestions.length} suggestions to CSV.`);
  };

  const likePct =
    analytics.totalVotes > 0 ? Math.round((analytics.totalLikes / analytics.totalVotes) * 100) : 0;
  const dislikePct = analytics.totalVotes > 0 ? 100 - likePct : 0;

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-[11px] font-medium text-[var(--subtle)]">Total Votes</p>
          <p className="tabular-nums mt-1.5 font-display text-2xl font-semibold text-[var(--text)]">
            {analytics.totalVotes}
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-[var(--muted)]">
            Across {analytics.votedArticles}/{posts.length} guides
          </p>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-[11px] font-medium text-[var(--subtle)]">Satisfaction Rate</p>
          <p
            className={`tabular-nums mt-1.5 font-display text-2xl font-semibold ${
              analytics.approvalRate === null
                ? 'text-[var(--text)]'
                : analytics.approvalRate >= 75
                ? 'text-emerald-600 dark:text-emerald-400'
                : analytics.approvalRate >= 50
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {analytics.approvalRate === null ? '—' : `${analytics.approvalRate}%`}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--soft)]">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${analytics.approvalRate ?? 0}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-[11px] font-medium text-[var(--subtle)]">Likes vs Dislikes</p>
          <div className="mt-1.5 flex items-baseline gap-3 font-display text-xl font-semibold sm:text-2xl">
            <span className="tabular-nums inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <ThumbsUp className="h-4 w-4" />
              {analytics.totalLikes}
            </span>
            <span className="tabular-nums inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <ThumbsDown className="h-4 w-4" />
              {analytics.totalDislikes}
            </span>
          </div>
          <p className="tabular-nums mt-1 text-[11px] text-[var(--muted)]">
            {analytics.totalVotes > 0 ? `${likePct}% positive · ${dislikePct}% negative` : 'No votes recorded yet'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-[11px] font-medium text-[var(--subtle)]">Open Suggestions</p>
          <p
            className={`tabular-nums mt-1.5 font-display text-2xl font-semibold ${
              analytics.openSuggestions > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[var(--text)]'
            }`}
          >
            {analytics.openSuggestions}
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-[var(--muted)]">
            {suggestions.length} total submitted
          </p>
        </div>
      </div>

      {/* Category Sentiment Breakdown */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-display text-sm font-semibold text-[var(--text)]">
            Sentiment by Category
          </h2>
          <span className="text-[11px] text-[var(--subtle)]">
            Emerald = Likes · Rose = Dislikes
          </span>
        </div>

        {analytics.categoryStats.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--subtle)]">No categories available yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {analytics.categoryStats.map((cat) => {
              const pctLike = cat.total > 0 ? (cat.likes / cat.total) * 100 : 0;
              const pctDislike = cat.total > 0 ? (cat.dislikes / cat.total) * 100 : 0;
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
                      className={`truncate font-medium transition-colors ${
                        categoryFilter === cat.id
                          ? 'text-[var(--signal)]'
                          : 'text-[var(--text)] hover:text-[var(--signal)]'
                      }`}
                    >
                      {cat.name}{' '}
                      <span className="text-[11px] font-normal text-[var(--subtle)]">
                        ({cat.docs} docs)
                      </span>
                    </button>
                    <span className="tabular-nums shrink-0 font-mono text-[11px] text-[var(--muted)]">
                      {cat.total > 0
                        ? `${cat.likes}↑ / ${cat.dislikes}↓ · ${Math.round(pctLike)}%`
                        : 'No votes'}
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--soft)]">
                    {cat.total > 0 && (
                      <>
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pctLike}%` }} />
                        <div className="h-full bg-rose-500 transition-all" style={{ width: `${pctDislike}%` }} />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-Article Breakdown */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--text)]">
              Article Performance Ranking
            </h2>
            <p className="text-[11px] text-[var(--subtle)]">
              {categoryFilter === 'all'
                ? 'Spot which guides need updates first.'
                : `Filtered to ${catMap.get(categoryFilter) ?? categoryFilter}.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)]"
              >
                All Categories
              </button>
            )}
            <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-0.5">
              {(
                [
                  ['dislikes', 'Most Disliked'],
                  ['lowest', 'Lowest %'],
                  ['likes', 'Most Liked'],
                  ['total', 'Most Votes'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setArticleSort(key)}
                  className={`whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    articleSort === key
                      ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {rankedArticles.length === 0 ? (
          <p className="mt-6 rounded-lg border border-dashed border-[var(--line)] py-8 text-center text-xs text-[var(--subtle)]">
            No votes or suggestions recorded for this selection yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[var(--line)]">
            {rankedArticles.map((row) => {
              const pLike = row.total > 0 ? (row.likes / row.total) * 100 : 0;
              const pDislike = row.total > 0 ? (row.dislikes / row.total) * 100 : 0;
              return (
                <div
                  key={row.post.id}
                  className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => onViewPost(row.post.id)}
                        className="truncate text-left text-sm font-medium text-[var(--text)] hover:text-[var(--signal)]"
                      >
                        {row.post.title}
                      </button>
                      <span className="text-[11px] text-[var(--subtle)]">{row.catName}</span>
                      {row.suggestionsCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:text-rose-400">
                          <MessageSquareWarning className="h-3 w-3" />
                          {row.suggestionsCount}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex h-2 max-w-xs flex-1 overflow-hidden rounded-full bg-[var(--soft)]">
                        {row.total > 0 && (
                          <>
                            <div className="h-full bg-emerald-500" style={{ width: `${pLike}%` }} />
                            <div className="h-full bg-rose-500" style={{ width: `${pDislike}%` }} />
                          </>
                        )}
                      </div>
                      <span className="tabular-nums font-mono text-[11px] text-[var(--muted)]">
                        {row.likes}↑ · {row.dislikes}↓{row.rate !== null ? ` (${row.rate}%)` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onViewPost(row.post.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Eye className="h-3 w-3" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditPost(row.post)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Dislike Suggestions Inbox */}
      <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--text)]">
              Reader Suggestions
            </h2>
            <p className="text-[11px] text-[var(--subtle)]">
              Comments submitted by signed-in readers when disliking a guide.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingSuggestions}
              onClick={() => void loadSuggestions()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSuggestions ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              disabled={filteredSuggestions.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-1 overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--soft)] p-0.5">
            {(
              [
                ['all', `All (${suggestions.length})`],
                ['open', `Open (${suggestions.filter((s) => s.status === 'open').length})`],
                ['resolved', `Resolved (${suggestions.filter((s) => s.status === 'resolved').length})`],
                ['dismissed', `Dismissed (${suggestions.filter((s) => s.status === 'dismissed').length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSugFilter(id)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  sugFilter === id
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
            <input
              type="text"
              value={sugSearch}
              onChange={(e) => setSugSearch(e.target.value)}
              placeholder="Search suggestions..."
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--page)] py-1.5 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
        </div>

        {sugError && (
          <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
            {sugError}
          </p>
        )}

        {loadingSuggestions ? (
          <div className="mt-6 space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-[var(--soft)]" />
            ))}
          </div>
        ) : filteredSuggestions.length === 0 ? (
          <p className="mt-6 rounded-lg border border-dashed border-[var(--line)] py-10 text-center text-xs text-[var(--subtle)]">
            {suggestions.length === 0
              ? 'No reader suggestions submitted yet.'
              : 'No suggestions match your current filter.'}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredSuggestions.map((s) => {
              const post = postMap.get(s.postId);
              const isBusy = busyId === s.id;
              return (
                <article
                  key={s.id}
                  className="rounded-xl border border-[var(--line)] bg-[var(--page)] p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => (post ? onViewPost(post.id) : undefined)}
                        className="truncate text-left text-xs font-semibold text-[var(--text)] hover:text-[var(--signal)]"
                      >
                        {s.postTitle}
                      </button>
                      <p className="mt-0.5 text-[11px] text-[var(--subtle)]">
                        {catMap.get(s.categoryId) ?? s.categoryId} · By {s.authorName} ·{' '}
                        {formatDateShort(s.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        s.status === 'open'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          : s.status === 'resolved'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'bg-[var(--soft)] text-[var(--subtle)]'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  <p className="mt-2.5 whitespace-pre-wrap rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs leading-relaxed text-[var(--text)]">
                    {s.suggestion}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {s.status !== 'resolved' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(s.id, 'resolved')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/10 disabled:opacity-50 dark:text-emerald-400"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Resolve</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(s.id, 'open')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reopen</span>
                      </button>
                    )}

                    {s.status !== 'dismissed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(s.id, 'dismissed')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-50"
                      >
                        <XCircle className="h-3 w-3" />
                        <span>Dismiss</span>
                      </button>
                    )}

                    {post && (
                      <button
                        type="button"
                        onClick={() => onEditPost(post)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit Doc</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeleteSuggestion(s.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-[11px] font-medium text-[var(--subtle)] hover:border-rose-500/25 hover:bg-rose-500/5 hover:text-rose-600 disabled:opacity-50 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
