import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Download,
  Edit3,
  List,
  Search,
  X,
} from 'lucide-react';
import {
  computeReadTime,
  computeWordCount,
  exportSinglePostAsHtml,
  exportSinglePostAsJson,
  exportSinglePostAsMarkdown,
  extractHeadings,
  formatDateShort,
} from '../lib/exporters';
import { MarkdownRenderer } from '../lib/markdown';
import { DocCategory, DocPost, SiteConfig, ThemeMode } from '../types/docs';

interface DocsViewProps {
  posts: DocPost[];
  categories: DocCategory[];
  selectedPostId: string | null;
  config: SiteConfig;
  theme: ThemeMode;
  bookmarks: string[];
  onToggleBookmark: (postId: string) => void;
  onSelectPost: (postId: string) => void;
  onEditPost: (post: DocPost) => void;
}

export function DocsView({
  posts,
  categories,
  selectedPostId,
  config,
  theme,
  bookmarks,
  onToggleBookmark,
  onSelectPost,
  onEditPost,
}: DocsViewProps) {
  const [sidebarFilter, setSidebarFilter] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeHeading, setActiveHeading] = useState<string>('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const readablePosts = useMemo(
    () =>
      posts
        .filter((p) => p.status !== 'archived')
        .sort((a, b) => a.order - b.order),
    [posts]
  );

  const activePost = useMemo(() => {
    if (selectedPostId) {
      const found = readablePosts.find((p) => p.id === selectedPostId);
      if (found) return found;
    }
    return readablePosts.find((p) => p.status === 'published') ?? readablePosts[0] ?? null;
  }, [readablePosts, selectedPostId]);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.order - b.order),
    [categories]
  );

  const filteredPosts = useMemo(() => {
    const q = sidebarFilter.trim().toLowerCase();
    if (!q) return readablePosts;
    return readablePosts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [readablePosts, sidebarFilter]);

  const headings = useMemo(
    () => (activePost ? extractHeadings(activePost.content) : []),
    [activePost]
  );

  const activeIndex = activePost
    ? readablePosts.findIndex((p) => p.id === activePost.id)
    : -1;
  const prevPost = activeIndex > 0 ? readablePosts[activeIndex - 1] : null;
  const nextPost =
    activeIndex >= 0 && activeIndex < readablePosts.length - 1
      ? readablePosts[activeIndex + 1]
      : null;

  useEffect(() => {
    setExportMenuOpen(false);
    setActiveHeading(headings[0]?.id ?? '');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activePost?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (headings.length === 0) return;
    const handleScroll = () => {
      let current = headings[0].id;
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 130) current = h.id;
        }
      }
      setActiveHeading(current);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  const renderNavList = () => (
    <div className="space-y-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
        <input
          type="text"
          value={sidebarFilter}
          onChange={(e) => setSidebarFilter(e.target.value)}
          placeholder="Filter docs..."
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
        />
      </div>

      {sortedCategories.map((category) => {
        const items = filteredPosts.filter((p) => p.categoryId === category.id);
        if (items.length === 0) return null;
        return (
          <div key={category.id}>
            <h3 className="mb-2 px-2.5 text-xs font-semibold text-[var(--text)]">
              {category.name}
            </h3>
            <ul className="space-y-0.5">
              {items.map((post) => {
                const isActive = activePost?.id === post.id;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPost(post.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[var(--signal-soft)] font-medium text-[var(--signal)]'
                          : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
                      }`}
                    >
                      <span className="truncate">{post.title}</span>
                      {post.status === 'draft' && (
                        <span className="shrink-0 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                          Draft
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );

  if (!activePost) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
          No documentation posts yet
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Create your first article from the Admin Console to populate the documentation reader.
        </p>
      </div>
    );
  }

  const categoryName = catMap.get(activePost.categoryId) ?? 'General';
  const isBookmarked = bookmarks.includes(activePost.id);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* Mobile Sidebar Bar */}
      <div className="no-print flex items-center justify-between border-b border-[var(--line)] py-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[var(--muted)]"
        >
          <List className="h-4 w-4" />
          <span>{categoryName} / {activePost.title}</span>
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="h-full w-72 overflow-y-auto border-r border-[var(--line)] bg-[var(--page)] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-[var(--text)]">
                Documentation
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="rounded p-1 text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavList()}
          </aside>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 py-10 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_210px] xl:gap-12">
        {/* Left Navigation Rail */}
        <aside className="no-print hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
            {renderNavList()}
          </div>
        </aside>

        {/* Main Documentation Content */}
        <article className="print-container min-w-0">
          {/* Top quiet metadata row + inline actions */}
          <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--subtle)]">
              <span>{categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{computeWordCount(activePost.content)} words</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{computeReadTime(activePost.content)} min read</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Updated {formatDateShort(activePost.updatedAt)}</span>
              {activePost.status === 'draft' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-amber-600 dark:text-amber-400">Draft preview</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleBookmark(activePost.id)}
                aria-pressed={isBookmarked}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isBookmarked
                    ? 'border-[var(--signal)]/35 bg-[var(--signal-soft)] text-[var(--signal)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => onEditPost(activePost)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export</span>
                </button>
                {exportMenuOpen && (
                  <div className="lumina-popover-enter absolute right-0 z-20 mt-1.5 w-44 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-elevated)] py-1 shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        exportSinglePostAsMarkdown(activePost, categoryName);
                        setExportMenuOpen(false);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                    >
                      Markdown (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportSinglePostAsHtml(activePost, categoryName, config, theme);
                        setExportMenuOpen(false);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                    >
                      HTML Document (.html)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportSinglePostAsJson(activePost);
                        setExportMenuOpen(false);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                    >
                      Raw JSON (.json)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <MarkdownRenderer content={activePost.content} />

          {/* Tags as quiet inline text */}
          {activePost.tags.length > 0 && (
            <div className="mt-10 border-t border-[var(--line)] pt-5 text-xs text-[var(--subtle)]">
              <span>Topics: </span>
              {activePost.tags.join(' · ')}
            </div>
          )}

          {/* Previous / Next Navigation */}
          <nav
            aria-label="Article pagination"
            className="no-print mt-10 grid grid-cols-1 gap-3 border-t border-[var(--line)] pt-6 sm:grid-cols-2"
          >
            {prevPost ? (
              <button
                type="button"
                onClick={() => onSelectPost(prevPost.id)}
                className="lumina-card-hover group flex flex-col items-start rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left hover:border-[var(--line-strong)]"
              >
                <span className="inline-flex items-center gap-1 text-xs text-[var(--subtle)]">
                  <ArrowLeft className="h-3 w-3" />
                  <span>Previous</span>
                </span>
                <span className="mt-1 font-display text-sm font-semibold text-[var(--text)] group-hover:text-[var(--signal)]">
                  {prevPost.title}
                </span>
              </button>
            ) : (
              <div />
            )}

            {nextPost ? (
              <button
                type="button"
                onClick={() => onSelectPost(nextPost.id)}
                className="lumina-card-hover group flex flex-col items-end rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-right hover:border-[var(--line-strong)]"
              >
                <span className="inline-flex items-center gap-1 text-xs text-[var(--subtle)]">
                  <span>Next</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
                <span className="mt-1 font-display text-sm font-semibold text-[var(--text)] group-hover:text-[var(--signal)]">
                  {nextPost.title}
                </span>
              </button>
            ) : (
              <div />
            )}
          </nav>
        </article>

        {/* Right Table of Contents */}
        <aside className="no-print hidden xl:block">
          <div className="sticky top-24">
            <p className="mb-3 text-xs font-semibold text-[var(--text)]">
              On this page
            </p>
            {headings.length === 0 ? (
              <p className="text-xs text-[var(--subtle)]">No subheadings</p>
            ) : (
              <ul className="space-y-1.5 border-l border-[var(--line)]">
                {headings.map((h) => {
                  const isActive = activeHeading === h.id;
                  return (
                    <li key={h.id}>
                      <a
                        href={`#${h.id}`}
                        className={`-ml-px block border-l py-0.5 text-xs leading-snug transition-colors ${
                          h.level === 3 ? 'pl-5' : 'pl-3'
                        } ${
                          isActive
                            ? 'border-[var(--signal)] font-medium text-[var(--signal)]'
                            : 'border-transparent text-[var(--subtle)] hover:text-[var(--text)]'
                        }`}
                      >
                        {h.text}
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
