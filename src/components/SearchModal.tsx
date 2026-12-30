import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, FileText, Moon, Search, Settings, Sun, X } from 'lucide-react';
import { DocCategory, DocPost, ThemeMode } from '../types/docs';

interface SearchModalProps {
  open: boolean;
  posts: DocPost[];
  categories: DocCategory[];
  theme: ThemeMode;
  onClose: () => void;
  onSelectPost: (postId: string) => void;
  onOpenAdmin: () => void;
  onOpenExport: () => void;
  onToggleTheme: () => void;
}

export function SearchModal({
  open,
  posts,
  categories,
  theme,
  onClose,
  onSelectPost,
  onOpenAdmin,
  onOpenExport,
  onToggleTheme,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = posts.filter((p) => p.status !== 'archived');
    if (!q) return visible.slice(0, 8);
    return visible.filter((post) => {
      const cat = (catMap.get(post.categoryId) ?? '').toLowerCase();
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q)) ||
        post.content.toLowerCase().includes(q) ||
        cat.includes(q)
      );
    });
  }, [posts, query, catMap]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-20 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Search documentation"
      onClick={onClose}
    >
      <div
        className="lumina-popover-enter w-full max-w-2xl overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--subtle)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documentation, tags, or commands..."
            className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-md p-1 text-[var(--subtle)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          <p className="px-3 py-1.5 text-xs font-medium text-[var(--subtle)]">
            {query.trim() ? `Matches (${results.length})` : 'Documentation'}
          </p>

          {results.length === 0 ? (
            <div className="px-3 py-10 text-center text-sm text-[var(--subtle)]">
              No articles matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map((post) => (
                <li key={post.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPost(post.id);
                      onClose();
                    }}
                    className="group flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[var(--soft)]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--subtle)]" />
                        <span className="truncate text-sm font-medium text-[var(--text)]">
                          {post.title}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate pl-5 text-xs text-[var(--subtle)]">
                        {catMap.get(post.categoryId) ?? 'General'}
                        {post.status === 'draft' ? ' · Draft' : ''} · {post.excerpt}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--subtle)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--signal)]" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-2 border-t border-[var(--line)] pt-2">
            <p className="px-3 py-1.5 text-xs font-medium text-[var(--subtle)]">
              Quick Actions
            </p>
            <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-3">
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
}
