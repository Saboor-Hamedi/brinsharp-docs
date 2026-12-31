import { useCallback, useEffect, useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import { docsClient } from '../../lib/docsApi';
import { DocPost, DocRevision } from '../../types/docs';

interface RevisionsDrawerProps {
  open: boolean;
  postId: string | null;
  onClose: () => void;
  onRestored: (post: DocPost) => void;
}

function formatRevTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function RevisionsDrawer({
  open,
  postId,
  onClose,
  onRestored,
}: RevisionsDrawerProps) {
  const [revisions, setRevisions] = useState<DocRevision[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError('');
    const res = await docsClient.listRevisions(id);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to load revision history.');
      setRevisions([]);
    } else {
      setRevisions(res.data.revisions);
      setSelectedId(res.data.revisions[0]?.id ?? null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open && postId) {
      void load(postId);
    }
  }, [open, postId, load]);

  if (!open || !postId) return null;

  const selected = revisions.find((r) => r.id === selectedId) ?? revisions[0] ?? null;

  const handleRestore = async () => {
    if (!selected || !postId) return;
    setRestoring(true);
    setError('');
    const res = await docsClient.restoreRevision(postId, selected.id);
    setRestoring(false);
    if (!res.ok || !res.data?.post) {
      setError(res.error ?? 'Failed to restore revision.');
      return;
    }
    onRestored(res.data.post);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[var(--line)] bg-[var(--page)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Document revision history"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4 sm:px-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
            <History className="h-4 w-4 text-[var(--signal)]" />
            <span>Revision History</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close revision history"
            className="grid min-h-[40px] min-w-[40px] place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)] sm:min-h-0 sm:min-w-0 sm:p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {error && (
            <div className="mb-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {error}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--muted)]">Loading snapshots…</p>
          ) : revisions.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--muted)]">
              No saved snapshots yet. Revisions are recorded automatically each time you save updates.
            </p>
          ) : (
            <div className="space-y-2.5">
              {revisions.map((rev) => {
                const active = selected?.id === rev.id;
                return (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setSelectedId(rev.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-[var(--signal)]/50 bg-[var(--signal-soft)]'
                        : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--text)]">
                        {rev.note}
                      </span>
                      <span className="tabular-nums shrink-0 font-mono text-[10px] text-[var(--subtle)]">
                        {rev.wordCount} words
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {rev.author} · {formatRevTime(rev.savedAt)}
                    </p>
                  </button>
                );
              })}

              {selected && (
                <div className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5">
                  <p className="mb-2 break-words text-[11px] font-semibold text-[var(--muted)]">
                    Snapshot Preview ({selected.title})
                  </p>
                  <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[var(--line)] bg-[var(--page)] p-3 font-mono text-[11px] leading-relaxed text-[var(--muted)]">
                    {selected.content.slice(0, 1400)}
                    {selected.content.length > 1400 ? '\n…' : ''}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span className="text-center text-[11px] text-[var(--subtle)] sm:text-left">
            Restoring creates a safety snapshot first
          </span>
          <button
            type="button"
            disabled={!selected || restoring}
            onClick={() => void handleRestore()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-50 sm:min-h-0 sm:w-auto sm:px-3.5 sm:py-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{restoring ? 'Restoring…' : 'Restore'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
