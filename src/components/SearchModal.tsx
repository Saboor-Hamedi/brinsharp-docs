import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, Hash, Search, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { quickTrigramSearch, splitHighlightSegments } from '../lib/trigramSearch';
import type {
  DocCategory,
  DocPost,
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
  isAdmin,
  onClose,
  onSelectPost,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  useFocusTrap(dialogRef, open, false);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 16);
    return () => clearTimeout(t);
  }, [open]);

  const localSearch = useMemo(
    () =>
      quickTrigramSearch(posts, categories, {
        query,
        includeUnpublished: isAdmin,
        limit: 12,
      }),
    [posts, categories, query, isAdmin]
  );

  const results = localSearch.results;
  const suggestion = query.trim() ? localSearch.suggestion : null;

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const openResult = useCallback(
    (item: SearchResultItem, jumpToHeading = false) => {
      onSelectPost(item.id, jumpToHeading ? item.headingId : undefined);
      onClose();
    },
    [onSelectPost, onClose]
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-3 pt-14 backdrop-blur-[4px] sm:px-4 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="lumina-popover-enter w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--subtle)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documentation..."
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent text-[14px] text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="rounded-md p-1 text-[var(--subtle)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden rounded border border-[var(--line)] bg-[var(--soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--subtle)] sm:inline">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-[56vh] overflow-y-auto p-1.5">
          {suggestion && (
            <div className="mx-1.5 mb-1.5 flex items-center gap-1.5 rounded-lg bg-[var(--signal-soft)] px-3 py-2 text-xs text-[var(--text)]">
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

          {results.length === 0 ? (
            <div className="px-4 py-12 text-center text-[13px] text-[var(--subtle)]">
              No results for &ldquo;{query}&rdquo;
            </div>
          ) : (
            <ul role="listbox" className="space-y-0.5">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id} role="option" aria-selected={isSelected}>
                    <button
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => openResult(item, false)}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isSelected ? 'bg-[var(--soft)]' : 'hover:bg-[var(--soft)]/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <FileText
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? 'text-[var(--signal)]' : 'text-[var(--subtle)]'
                            }`}
                          />
                          <span className="truncate text-[13.5px] font-medium text-[var(--text)]">
                            <HighlightText text={item.title} query={query} />
                          </span>
                          {item.status === 'draft' && (
                            <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
                              Draft
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate pl-5.5 text-xs text-[var(--subtle)]">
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
                            className="mt-1 ml-5.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--signal)] hover:underline"
                          >
                            <Hash className="h-3 w-3" />
                            <span>{item.headingText}</span>
                          </span>
                        )}
                      </div>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                          isSelected
                            ? 'translate-x-0.5 text-[var(--signal)]'
                            : 'text-[var(--subtle)] opacity-0 group-hover:opacity-100'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Minimal Keyboard Footer */}
        <div className="flex items-center justify-between border-t border-[var(--line)] bg-[var(--soft)]/35 px-4 py-2 text-[11px] text-[var(--subtle)]">
          <span>
            {results.length} {results.length === 1 ? 'result' : 'results'}
          </span>
          <div className="hidden items-center gap-3 sm:flex">
            <span>↑↓ navigate</span>
            <span>↵ open</span>
            <span>esc close</span>
          </div>
        </div>
      </div>
    </div>
  );
});
