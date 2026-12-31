import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  FileText,
  Hash,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { quickTrigramSearch, splitHighlightSegments } from '../lib/trigramSearch';
import { useFocusTrap } from '../hooks/useFocusTrap';
import type {
  DocCategory,
  DocPost,
  SearchMatchSource,
  SearchResultItem,
  ThemeMode,
} from '../types/docs';

interface SearchModalProps {
  open: boolean;
  posts: DocPost[];
  categories: DocCategory[];
  theme: ThemeMode;
  isAdmin: boolean;
  onClose: () => void;
  onSelectPost: (postId: string, headingId?: string) => void;
  onOpenAdmin: () => void;
  onOpenExport: () => void;
  onToggleTheme: () => void;
}

const RECENT_KEY = 'lumina_recent_searches_v1';
const MAX_RECENTS = 5;

const MATCH_LABELS: Record<SearchMatchSource, string> = {
  browse: 'Guide',
  title: 'Title',
  tag: 'Tag',
  heading: 'Section',
  fulltext: 'Match',
  trigram: 'Fuzzy',
};

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

function saveRecentSearch(query: string): string[] {
  const clean = query.trim().slice(0, 60);
  if (clean.length < 2) return loadRecentSearches();
  const prev = loadRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase());
  const next = [clean, ...prev].slice(0, MAX_RECENTS);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const segments = useMemo(() => splitHighlightSegments(text, query), [text, query]);
  if (segments.length === 0) return <>{text}</>;
  return (
    <>
      {segments.map((seg, i) =>
        seg.matched ? (
          <mark
            key={i}
            className="rounded-sm bg-[var(--signal-soft)] px-0.5 font-medium text-[var(--signal)]"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </>
  );
}

export const SearchModal = memo(function SearchModal({
  open,
  posts,
  categories,
  theme,
  isAdmin,
  onClose,
  onSelectPost,
  onOpenAdmin,
  onOpenExport,
  onToggleTheme,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recents, setRecents] = useState<string[]>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  useFocusTrap(dialogRef, open, false);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveCategory('');
      setActiveIndex(0);
      setRecents(loadRecentSearches());
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Instant client-side trigram search (zero extra Firestore reads per keystroke)
  const localSearch = useMemo(
    () =>
      quickTrigramSearch(posts, categories, {
        query,
        categoryId: activeCategory || undefined,
        includeUnpublished: isAdmin,
        limit: 16,
      }),
    [posts, categories, query, activeCategory, isAdmin]
  );

  const results = localSearch.results;
  const suggestion = query.trim() ? localSearch.suggestion : null;

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query, activeCategory]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const openResult = useCallback(
    (item: SearchResultItem, jumpToHeading = false) => {
      if (query.trim().length >= 2) {
        setRecents(saveRecentSearch(query));
      }
      onSelectPost(item.id, jumpToHeading ? item.headingId : undefined);
      onClose();
    },
    [query, onSelectPost, onClose]
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          results.length === 0 ? 0 : (i - 1 + results.length) % results.length
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        const target = e.target as HTMLElement | null;
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        openResult(results[activeIndex], Boolean(results[activeIndex].headingId));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose, openResult]);

  const clearRecents = () => {
    setRecents([]);
    try {
      window.localStorage.removeItem(RECENT_KEY);
    } catch {
      // ignore
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-12 backdrop-blur-[3px] sm:px-4 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="lumina-popover-enter w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--subtle)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, tags, headings, or fuzzy terms..."
            className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--subtle)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-md p-1 text-[var(--subtle)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category filter bar */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[var(--line)] px-4 py-2">
          <button
            type="button"
            onClick={() => setActiveCategory('')}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
              activeCategory === ''
                ? 'bg-[var(--signal)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory((curr) => (curr === cat.id ? '' : cat.id))}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                activeCategory === cat.id
                  ? 'bg-[var(--signal)] text-white'
                  : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2">
          {/* Recent searches when input is blank */}
          {!query.trim() && recents.length > 0 && (
            <div className="mb-2 border-b border-[var(--line)] pb-2">
              <div className="flex items-center justify-between px-3 py-1">
                <p className="text-[11px] font-medium text-[var(--subtle)]">Recent searches</p>
                <button
                  type="button"
                  onClick={clearRecents}
                  className="text-[11px] text-[var(--subtle)] transition-colors hover:text-[var(--text)]"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 px-3 pt-0.5">
                {recents.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQuery(item)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1 text-xs text-[var(--muted)] transition-colors hover:border-[var(--signal)]/40 hover:text-[var(--text)]"
                  >
                    <Clock className="h-3 w-3 text-[var(--subtle)]" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Typo suggestion */}
          {suggestion && (
            <div className="mx-2 mb-2 flex items-center gap-2 rounded-lg bg-[var(--signal-soft)] px-3 py-2 text-xs text-[var(--text)]">
              <span className="text-[var(--muted)]">Did you mean</span>
              <button
                type="button"
                onClick={() => setQuery(suggestion)}
                className="font-semibold text-[var(--signal)] underline decoration-[var(--signal)]/40 underline-offset-2 hover:text-[var(--signal-hot)]"
              >
                {suggestion}
              </button>
              <span className="text-[var(--muted)]">?</span>
            </div>
          )}

          <div className="flex items-center justify-between px-3 py-1.5">
            <p className="text-xs font-medium text-[var(--subtle)]">
              {query.trim()
                ? `Matches (${results.length})`
                : activeCategory
                ? `Category guides (${results.length})`
                : 'Documentation'}
            </p>
            <span className="hidden text-[11px] text-[var(--subtle)] sm:inline">
              ↑↓ Navigate · Enter Open
            </span>
          </div>

          {results.length === 0 ? (
            <div className="px-3 py-10 text-center text-sm text-[var(--subtle)]">
              No articles matched &ldquo;{query}&rdquo;.
              {activeCategory && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('')}
                  className="ml-2 text-[var(--signal)] underline underline-offset-2"
                >
                  Search all categories
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => openResult(item, false)}
                      className={`group flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-[var(--soft)]' : 'hover:bg-[var(--soft)]/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <FileText
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? 'text-[var(--signal)]' : 'text-[var(--subtle)]'
                            }`}
                          />
                          <span className="truncate text-sm font-medium text-[var(--text)]">
                            <HighlightText text={item.title} query={query} />
                          </span>
                          <span className="text-[11px] text-[var(--subtle)]">
                            {MATCH_LABELS[item.matchSource]}
                          </span>
                          {item.status === 'draft' && (
                            <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              Draft
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 pl-5 text-xs leading-relaxed text-[var(--subtle)]">
                          <span className="font-medium text-[var(--muted)]">{item.categoryName}</span>
                          {' · '}
                          <HighlightText text={item.snippet || item.excerpt} query={query} />
                        </p>
                        {item.headingId && item.headingText && (
                          <span
                            role="link"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              openResult(item, true);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                openResult(item, true);
                              }
                            }}
                            className="mt-1 ml-5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--signal)] hover:underline"
                          >
                            <Hash className="h-3 w-3" />
                            <span>Jump to {item.headingText}</span>
                          </span>
                        )}
                      </div>
                      <ArrowRight
                        className={`mt-1 h-4 w-4 shrink-0 transition-transform ${
                          isSelected
                            ? 'translate-x-0.5 text-[var(--signal)]'
                            : 'text-[var(--subtle)] group-hover:translate-x-0.5 group-hover:text-[var(--signal)]'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Quick Actions */}
          <div className="mt-2 border-t border-[var(--line)] pt-2">
            <p className="px-3 py-1.5 text-xs font-medium text-[var(--subtle)]">Quick Actions</p>
            <div className={`grid grid-cols-1 gap-0.5 ${isAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}`}>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAdmin();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Settings className="h-3.5 w-3.5 text-[var(--subtle)]" />
                    <span>Admin Console</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenExport();
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                  >
                    <Download className="h-3.5 w-3.5 text-[var(--subtle)]" />
                    <span>Export All Data</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onToggleTheme();
                  onClose();
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 text-[var(--subtle)]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[var(--subtle)]" />
                )}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
