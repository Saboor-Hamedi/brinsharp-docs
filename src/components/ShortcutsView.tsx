import { memo, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { LUMINA_SHORTCUTS } from '../data/seedMeta';

export const ShortcutsView = memo(function ShortcutsView() {
  const [platform, setPlatform] = useState<'win' | 'mac'>('win');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LUMINA_SHORTCUTS;
    return LUMINA_SHORTCUTS.filter(
      (s) =>
        s.action.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
    );
  }, [query]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const item of filtered) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text)]">
            Keyboard Shortcuts
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--muted)]">
            Quick keys to move around and get things done faster.
          </p>
        </div>

        <div className="inline-flex h-9 shrink-0 items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-0.5">
          <button
            type="button"
            onClick={() => setPlatform('win')}
            className={`inline-flex h-full cursor-pointer items-center whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
              platform === 'win'
                ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            Windows / Linux
          </button>
          <button
            type="button"
            onClick={() => setPlatform('mac')}
            className={`inline-flex h-full cursor-pointer items-center whitespace-nowrap rounded-md px-3 text-xs font-medium transition-colors ${
              platform === 'mac'
                ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            macOS
          </button>
        </div>
      </div>

      <div className="relative mt-6 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search shortcuts..."
          className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
        />
      </div>

      <div className="mt-8 space-y-8">
        {groups.length === 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--subtle)]">
            No shortcuts matched &ldquo;{query}&rdquo;.
          </div>
        ) : (
          groups.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-2.5 font-display text-sm font-semibold text-[var(--muted)]">
                {category}
              </h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full border-collapse text-left text-sm">
                  <tbody className="divide-y divide-[var(--line)]">
                    {items.map((item) => {
                      const keys = platform === 'mac' ? item.macKeys : item.winKeys;
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-[var(--soft)]/50">
                          <td className="w-[38%] px-4 py-3 font-medium text-[var(--text)]">
                            {item.action}
                          </td>
                          <td className="hidden px-4 py-3 text-[var(--muted)] sm:table-cell">
                            {item.description}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1">
                              {keys.map((key, idx) => (
                                <span key={`${item.id}-${key}`} className="inline-flex items-center gap-1">
                                  <kbd className="rounded border border-[var(--line-strong)] bg-[var(--soft)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text)]">
                                    {key}
                                  </kbd>
                                  {idx < keys.length - 1 && (
                                    <span className="text-[11px] text-[var(--subtle)]">+</span>
                                  )}
                                </span>
                              ))}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
});
