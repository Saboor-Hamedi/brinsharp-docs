import { memo, useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import { LUMINA_SHORTCUTS } from '../data/seedDocs';
import { useCopyFeedback } from '../hooks/useCopyFeedback';

const SCRIPT_ROWS = [
  { cmd: 'npm run dev', purpose: 'Start local development server with live reload' },
  { cmd: 'npm run build:win', purpose: 'Bundle Windows installer (.exe / .msi)' },
  { cmd: 'npm run build:mac', purpose: 'Bundle macOS Universal .dmg package' },
  { cmd: 'npm run build:linux', purpose: 'Bundle Linux AppImage / .deb package' },
  { cmd: 'npm run test:all', purpose: 'Run TypeScript check, Vitest suite, and Cargo tests' },
  { cmd: 'npm run typecheck', purpose: 'Verify TypeScript static types only' },
  { cmd: 'npm run test:run', purpose: 'Execute Vitest unit and integration suite' },
  { cmd: 'npm run test:rust', purpose: 'Execute crates/lumina_core Cargo unit tests' },
];

export const ShortcutsView = memo(function ShortcutsView() {
  const [platform, setPlatform] = useState<'win' | 'mac'>('win');
  const [query, setQuery] = useState('');
  const { copiedKey: copiedCmd, copyText } = useCopyFeedback(1600);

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

  const handleCopy = (cmd: string) => {
    void copyText(cmd, cmd);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text)]">
            Shortcuts &amp; CLI Reference
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            Core keyboard shortcuts from <code className="font-mono text-xs">brain/shortcuts.md</code> and repository build scripts.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1">
          <button
            type="button"
            onClick={() => setPlatform('win')}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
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
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              platform === 'mac'
                ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            macOS
          </button>
        </div>
      </div>

      <div className="relative mt-8 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter shortcuts..."
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] py-2 pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
        />
      </div>

      <div className="mt-8 space-y-10">
        {groups.length === 0 ? (
          <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--subtle)]">
            No shortcuts matched &ldquo;{query}&rdquo;.
          </div>
        ) : (
          groups.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-3 font-display text-base font-semibold text-[var(--text)]">
                {category}
              </h2>
              <div className="overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
                <table className="w-full border-collapse text-left text-sm">
                  <tbody className="divide-y divide-[var(--line)]">
                    {items.map((item) => {
                      const keys = platform === 'mac' ? item.macKeys : item.winKeys;
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-[var(--soft)]/60">
                          <td className="w-[34%] px-4 py-3.5 font-medium text-[var(--text)]">
                            {item.action}
                          </td>
                          <td className="hidden px-4 py-3.5 text-[var(--muted)] sm:table-cell">
                            {item.description}
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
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

      {/* CLI Commands */}
      <section className="mt-14 border-t border-[var(--line)] pt-10">
        <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--text)]">
          Repository npm Scripts
        </h2>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          Click any command to copy it to your clipboard.
        </p>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)]">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--soft)]/70">
                <th className="px-4 py-2.5 text-xs font-semibold text-[var(--muted)]">
                  Command
                </th>
                <th className="px-4 py-2.5 text-xs font-semibold text-[var(--muted)]">
                  Purpose
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[var(--muted)]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {SCRIPT_ROWS.map((row) => (
                <tr key={row.cmd} className="transition-colors hover:bg-[var(--soft)]/60">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-[var(--text)]">
                    {row.cmd}
                  </td>
                  <td className="px-4 py-3 text-[var(--muted)]">
                    {row.purpose}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleCopy(row.cmd)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
                    >
                      {copiedCmd === row.cmd ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--signal)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
});
