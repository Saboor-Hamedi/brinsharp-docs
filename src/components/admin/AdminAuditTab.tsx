import { useCallback, useEffect, useState } from 'react';
import { FileText, RefreshCw, Shield } from 'lucide-react';
import { authClient } from '../../lib/auth';
import { AuditCategory, AuditEvent } from '../../types/docs';

function formatAuditTime(iso: string): string {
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

export function AdminAuditTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [filter, setFilter] = useState<'all' | AuditCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (cat: 'all' | AuditCategory) => {
    setLoading(true);
    setError('');
    const res = await authClient.listAuditEvents(cat === 'all' ? undefined : cat);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Unable to load activity log.');
    } else {
      setEvents(res.data.events);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            Security &amp; Content Activity
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Recent sign-ins, role updates, publishes, and revision restores recorded in Firestore.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="grid flex-1 grid-cols-3 items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:inline-flex sm:flex-none">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'auth', label: 'Auth' },
                { id: 'content', label: 'Content' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-center text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                  filter === item.id
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              void load(filter);
              onNotify('Activity log refreshed.');
            }}
            aria-label="Refresh activity log"
            className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)] sm:min-h-0 sm:min-w-0 sm:py-1.5"
          >
            <RefreshCw className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
          {error}
        </div>
      )}

      <div className="soothing-card overflow-hidden rounded-2xl">
        {loading && events.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[var(--muted)]">
            Loading recent activity…
          </div>
        ) : events.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-[var(--muted)]">
            No activity recorded for this filter yet.
          </div>
        ) : (
          <>
          <div className="divide-y divide-[var(--line)] md:hidden">
            {events.map((ev) => {
              const isAuth = ev.category === 'auth';
              const isFailure = ev.action === 'login_failed';
              return (
                <div key={ev.id} className="space-y-1.5 px-4 py-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isFailure
                          ? 'text-rose-400'
                          : isAuth
                          ? 'text-[var(--signal)]'
                          : 'text-sky-400'
                      }`}
                    >
                      {isAuth ? <Shield className="h-3 w-3 shrink-0" /> : <FileText className="h-3 w-3 shrink-0" />}
                      <span className="break-words">{ev.actorName}</span>
                    </span>
                    <span className="tabular-nums text-[var(--subtle)]">
                      {formatAuditTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="break-words leading-relaxed text-[var(--muted)]">{ev.summary}</p>
                  {ev.target && (
                    <p className="break-all font-mono text-[11px] text-[var(--subtle)]">{ev.target}</p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--soft)]/60 text-[11px] font-semibold text-[var(--muted)]">
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {events.map((ev) => {
                  const isAuth = ev.category === 'auth';
                  const isFailure = ev.action === 'login_failed';
                  return (
                    <tr key={ev.id} className="transition-colors hover:bg-[var(--soft)]/40">
                      <td className="tabular-nums whitespace-nowrap px-4 py-3 text-[var(--subtle)]">
                        {formatAuditTime(ev.timestamp)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isFailure
                              ? 'text-rose-400'
                              : isAuth
                              ? 'text-[var(--signal)]'
                              : 'text-sky-400'
                          }`}
                        >
                          {isAuth ? (
                            <Shield className="h-3 w-3" />
                          ) : (
                            <FileText className="h-3 w-3" />
                          )}
                          <span>{isAuth ? 'Auth' : 'Content'}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-[var(--text)]">
                        {ev.actorName}
                      </td>
                      <td className="px-4 py-3 text-[var(--muted)]">{ev.summary}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 font-mono text-[11px] text-[var(--subtle)]">
                        {ev.target || '—'}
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
    </div>
  );
}
