import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Download,
  Edit3,
  Link2,
  List,
  Search,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { docsClient } from '../lib/docsApi';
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
import { DocCategory, DocFeedback, DocPost, SiteConfig, ThemeMode } from '../types/docs';

interface DocsViewProps {
  posts: DocPost[];
  categories: DocCategory[];
  feedbackMap: Record<string, DocFeedback>;
  selectedPostId: string | null;
  config: SiteConfig;
  theme: ThemeMode;
  isAdmin: boolean;
  bookmarks: string[];
  onToggleBookmark: (postId: string) => void;
  onSelectPost: (postId: string) => void;
  onEditPost: (post: DocPost) => void;
  onFeedbackUpdated: (postId: string, feedback: DocFeedback) => void;
  onNotify: (msg: string) => void;
}

export const DocsView = memo(function DocsView({
  posts,
  categories,
  feedbackMap,
  selectedPostId,
  config,
  theme,
  isAdmin,
  bookmarks,
  onToggleBookmark,
  onSelectPost,
  onEditPost,
  onFeedbackUpdated,
  onNotify,
}: DocsViewProps) {
  const [sidebarFilter, setSidebarFilter] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeHeading, setActiveHeading] = useState<string>('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});
  const [voting, setVoting] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const readablePosts = useMemo(
    () =>
      posts
        .filter((p) => (isAdmin ? p.status !== 'archived' : p.status === 'published'))
        .sort((a, b) => a.order - b.order),
    [posts, isAdmin]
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

  const activeMeta = useMemo(() => {
    if (!activePost) return null;
    return {
      categoryName: catMap.get(activePost.categoryId) ?? 'General',
      words: computeWordCount(activePost.content),
      readTime: computeReadTime(activePost.content),
      updated: formatDateShort(activePost.updatedAt),
    };
  }, [activePost, catMap]);

  const activeIndex = activePost
    ? readablePosts.findIndex((p) => p.id === activePost.id)
    : -1;
  const prevPost = activeIndex > 0 ? readablePosts[activeIndex - 1] : null;
  const nextPost =
    activeIndex >= 0 && activeIndex < readablePosts.length - 1
      ? readablePosts[activeIndex + 1]
      : null;

  // Reset progress bar and scroll cleanly (honoring #hash if present); URL sync handled by App router
  useEffect(() => {
    if (!activePost) return;
    setExportMenuOpen(false);
    setLinkCopied(false);
    setActiveHeading(headings[0]?.id ?? '');
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(0)';
    }

    let cancelled = false;
    void docsClient.getUserFeedbackVote(activePost.id).then((existingVote) => {
      if (!cancelled && existingVote !== null) {
        setVotedIds((prev) => ({ ...prev, [activePost.id]: existingVote }));
      }
    });

    const hashId = window.location.hash.replace(/^#/, '');
    if (hashId) {
      requestAnimationFrame(() => {
        const target = document.getElementById(hashId);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    return () => {
      cancelled = true;
    };
  }, [activePost?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // GPU-composited scroll progress + rAF-throttled active heading spy (zero re-renders for progress)
  useEffect(() => {
    let ticking = false;
    let lastHeading = '';
    const update = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (headings.length > 0) {
        let current = headings[0].id;
        for (const h of headings) {
          const el = document.getElementById(h.id);
          if (el && el.getBoundingClientRect().top <= 130) {
            current = h.id;
          }
        }
        if (current !== lastHeading) {
          lastHeading = current;
          setActiveHeading(current);
        }
      }
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [headings]);

  // Click-outside & Escape close for export popover and mobile drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setMobileDrawerOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft' && prevPost) onSelectPost(prevPost.id);
      else if (e.key === 'ArrowRight' && nextPost) onSelectPost(nextPost.id);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [prevPost, nextPost, onSelectPost]);

  const handleCopyPageLink = async () => {
    if (!activePost) return;
    const url = `${window.location.origin}/docs/${encodeURIComponent(activePost.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      onNotify('Copied article link.');
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      onNotify('Unable to copy link.');
    }
  };

  const handleFeedback = async (helpful: boolean) => {
    if (!activePost || voting || votedIds[activePost.id] !== undefined) return;
    setVoting(true);
    const res = await docsClient.submitFeedback(activePost.id, helpful);
    setVoting(false);
    if (res.ok && res.data?.feedback) {
      onFeedbackUpdated(activePost.id, res.data.feedback);
      setVotedIds((prev) => ({ ...prev, [activePost.id]: helpful }));
      onNotify(res.data.alreadyVoted ? 'You already voted on this article.' : 'Thanks for your feedback!');
    } else if (res.error) {
      onNotify(res.error);
    }
  };

  const renderNavList = () => (
    <div className="space-y-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
        <input
          type="text"
          value={sidebarFilter}
          onChange={(e) => setSidebarFilter(e.target.value)}
          placeholder="Filter docs..."
          className="lumina-focus-ring w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)]"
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
                      className={`lumina-focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors lg:py-1.5 ${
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

  if (!activePost || !activeMeta) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
          No documentation synced yet
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Sign in as an administrator and click <strong>Sync GitHub</strong> in the Admin Console to load all live documentation from <code className="font-mono text-xs">brain/</code> into Firestore.
        </p>
      </div>
    );
  }

  const isBookmarked = bookmarks.includes(activePost.id);
  const counts = feedbackMap[activePost.id] ?? { helpful: 0, notHelpful: 0 };
  const userVote = votedIds[activePost.id];

  return (
    <div className="relative mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-12">
      {/* Zero-re-render GPU reading progress bar */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed left-0 right-0 top-[60px] z-30 h-[2px] bg-transparent sm:top-16"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[var(--signal)]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Compact Mobile Drawer Trigger */}
      <div className="no-print -mx-4 flex items-center justify-between border-b border-[var(--line)] bg-[var(--page)]/92 px-4 py-2.5 backdrop-blur-md sm:-mx-8 sm:px-8 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex min-h-[36px] min-w-0 items-center gap-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--text)]"
        >
          <List className="h-4 w-4 shrink-0 text-[var(--signal)]" />
          <span className="truncate">
            {activeMeta.categoryName} / <strong className="font-semibold text-[var(--text)]">{activePost.title}</strong>
          </span>
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="h-full w-[min(19rem,84vw)] overflow-y-auto border-r border-[var(--line)] bg-[var(--page)] p-5 shadow-2xl"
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
                className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavList()}
          </aside>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 py-8 lg:grid-cols-[248px_minmax(0,1fr)] lg:py-10 xl:grid-cols-[248px_minmax(0,1fr)_212px] xl:gap-12">
        {/* Left Navigation Rail */}
        <aside className="no-print hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
            {renderNavList()}
          </div>
        </aside>

        {/* Main Content */}
        <article className="print-container min-w-0">
          <div className="no-print mb-6 border-b border-[var(--line)] pb-4">
            <p className="mb-2 truncate text-[11px] font-medium text-[var(--subtle)]">
              Docs <span className="mx-1 opacity-50">/</span> {activeMeta.categoryName}
              <span className="mx-1 opacity-50">/</span>
              <span className="text-[var(--muted)]">{activePost.title}</span>
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--subtle)]">
                <span>By {activePost.author}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeMeta.words} words</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeMeta.readTime} min read</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Updated {activeMeta.updated}</span>
                {activePost.status === 'draft' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-600 dark:text-amber-400">Draft preview</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPageLink()}
                  className="lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                >
                  {linkCopied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--signal)]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{linkCopied ? 'Copied' : 'Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(activePost.id)}
                  aria-pressed={isBookmarked}
                  className={`lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isBookmarked
                      ? 'border-[var(--signal)]/35 bg-[var(--signal-soft)] text-[var(--signal)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onEditPost(activePost)}
                    className="lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}

                <div ref={exportMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen((v) => !v)}
                    aria-expanded={exportMenuOpen}
                    className="lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export</span>
                  </button>
                  {exportMenuOpen && (
                    <div className="lumina-popover-enter absolute right-0 z-20 mt-1.5 w-44 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] py-1 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          exportSinglePostAsMarkdown(activePost, activeMeta.categoryName);
                          setExportMenuOpen(false);
                        }}
                        className="block w-full px-3.5 py-2 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                      >
                        Markdown (.md)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportSinglePostAsHtml(activePost, activeMeta.categoryName, config, theme);
                          setExportMenuOpen(false);
                        }}
                        className="block w-full px-3.5 py-2 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                      >
                        HTML Document (.html)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportSinglePostAsJson(activePost);
                          setExportMenuOpen(false);
                        }}
                        className="block w-full px-3.5 py-2 text-left text-xs text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
                      >
                        Raw JSON (.json)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <MarkdownRenderer content={activePost.content} />

          {activePost.tags.length > 0 && (
            <div className="mt-10 border-t border-[var(--line)] pt-5 text-xs text-[var(--subtle)]">
              <span>Topics: </span>
              {activePost.tags.join(' · ')}
            </div>
          )}

          {activePost.status === 'published' && (
            <div className="no-print mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
              <span className="text-xs font-medium text-[var(--muted)]">
                {userVote !== undefined
                  ? 'Thank you — your feedback helps improve Lumina docs.'
                  : 'Was this page helpful?'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={voting || userVote !== undefined}
                  onClick={() => void handleFeedback(true)}
                  className={`lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    userVote === true
                      ? 'border-[var(--signal)]/40 bg-[var(--signal-soft)] text-[var(--signal)]'
                      : 'border-[var(--line)] bg-[var(--soft)] text-[var(--muted)] hover:border-[var(--signal)]/40 hover:text-[var(--text)] disabled:opacity-60'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>Yes</span>
                  {counts.helpful > 0 && (
                    <span className="tabular-nums font-mono text-[10px] opacity-75">
                      {counts.helpful}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  disabled={voting || userVote !== undefined}
                  onClick={() => void handleFeedback(false)}
                  className={`lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    userVote === false
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                      : 'border-[var(--line)] bg-[var(--soft)] text-[var(--muted)] hover:border-rose-400/40 hover:text-[var(--text)] disabled:opacity-60'
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  <span>No</span>
                  {counts.notHelpful > 0 && (
                    <span className="tabular-nums font-mono text-[10px] opacity-75">
                      {counts.notHelpful}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Previous / Next Navigation */}
          <nav
            aria-label="Article pagination"
            className="no-print mt-8 grid grid-cols-1 gap-3 border-t border-[var(--line)] pt-6 sm:grid-cols-2"
          >
            {prevPost ? (
              <button
                type="button"
                onClick={() => onSelectPost(prevPost.id)}
                className="lumina-card-hover lumina-focus-ring group flex flex-col items-start rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-left hover:border-[var(--line-strong)]"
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
                className="lumina-card-hover lumina-focus-ring group flex flex-col items-end rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-right hover:border-[var(--line-strong)]"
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
            <p className="mb-3 text-xs font-semibold text-[var(--text)]">On this page</p>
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
});
