import React, { memo, useMemo, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';
import { slugify } from './exporters';

const HeadingAnchor = memo(function HeadingAnchor({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${id}`;
      window.history.replaceState(null, '', `#${id}`);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label="Copy section link"
      title="Copy section link"
      className="no-print ml-2 inline-flex align-middle opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 text-[var(--subtle)] hover:text-[var(--signal)]"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[var(--signal)]" /> : <Link2 className="h-3.5 w-3.5" />}
    </button>
  );
});

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

const CodeBlock = memo(function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="my-6 overflow-hidden rounded-lg border border-[var(--line)] bg-[#0f141d]">
      <div className="flex items-center justify-between border-b border-slate-700/35 px-4 py-2 text-xs text-slate-400">
        <span className="font-mono">{language || 'text'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]/50"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed text-neutral-100">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
});

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|<kbd>[^<]+<\/kbd>|\[[^\]]+\]\([^)]+\))/gi;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={key} className="font-semibold text-[var(--text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={key}
          className="rounded border border-[var(--line)] bg-[var(--soft)] px-1.5 py-0.5 font-mono text-[0.86em] text-[var(--text)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    const kbdMatch = part.match(/^<kbd>([^<]+)<\/kbd>$/i);
    if (kbdMatch) {
      return (
        <kbd
          key={key}
          className="inline-flex items-center rounded border border-[var(--line-strong)] bg-[var(--soft)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text)]"
        >
          {kbdMatch[1]}
        </kbd>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const label = linkMatch[1];
      const href = linkMatch[2];
      if (!isSafeUrl(href)) {
        return <span key={key}>{label}</span>;
      }
      const isExternal = href.startsWith('http://') || href.startsWith('https://');
      return (
        <a
          key={key}
          href={href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="font-medium underline text-[var(--signal)] decoration-[var(--signal)]/40 underline-offset-4 transition-colors hover:decoration-[var(--signal)]"
        >
          {label}
        </a>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export const MarkdownRenderer = memo(function MarkdownRenderer({
  content,
}: {
  content: string;
}) {
  const blocks = useMemo(() => {
    const lines = content.split('\n');
    const out: React.ReactNode[] = [];
    const headingCount = new Map<string, number>();
    let i = 0;

    const getHeadingId = (text: string) => {
      const clean = text.replace(/`/g, '').replace(/\*\*/g, '').trim();
      const base = slugify(clean);
      const count = headingCount.get(base) ?? 0;
      headingCount.set(base, count + 1);
      return count === 0 ? base : `${base}-${count}`;
    };

    const blocks = out;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code blocks
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<CodeBlock key={`code-${i}`} code={codeLines.join('\n')} language={language} />);
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = getHeadingId(text);
      if (level === 1) {
        blocks.push(
          <h1
            key={`h1-${i}`}
            id={id}
            className="text-balance mt-2 mb-5 scroll-mt-24 font-display text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl"
          >
            {renderInline(text, `h1-${i}`)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            id={id}
            className="group text-balance mt-11 mb-4 scroll-mt-24 border-b border-[var(--line)] pb-2.5 font-display text-xl font-semibold tracking-tight text-[var(--text)] sm:text-2xl"
          >
            {renderInline(text, `h2-${i}`)}
            <HeadingAnchor id={id} />
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={`h3-${i}`}
            id={id}
            className="group mt-8 mb-3 scroll-mt-24 font-display text-lg font-semibold tracking-tight text-[var(--text)]"
          >
            {renderInline(text, `h3-${i}`)}
            <HeadingAnchor id={id} />
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h4-${i}`}
            id={id}
            className="mt-6 mb-2 scroll-mt-24 font-display text-base font-semibold text-[var(--text)]"
          >
            {renderInline(text, `h4-${i}`)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Markdown Tables
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().startsWith('|') &&
      lines[i + 1].includes('-')
    ) {
      const headers = line
        .trim()
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .trim()
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim())
        );
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-6 overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--surface)]"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--soft)]/70">
                {headers.map((header, hi) => (
                  <th
                    key={`th-${hi}`}
                    className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold text-[var(--muted)]"
                  >
                    {renderInline(header, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]/80">
              {rows.map((row, ri) => (
                <tr key={`tr-${ri}`} className="transition-colors hover:bg-[var(--soft)]/60">
                  {row.map((cell, ci) => (
                    <td
                      key={`td-${ri}-${ci}`}
                      className="tabular-nums px-4 py-3 text-[var(--muted)]"
                    >
                      {renderInline(cell, `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Callouts / Blockquotes (hairline all-around border, no thick left bar)
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const joined = quoteLines.join(' ');
      const isWarning = /\*\*Warning:\*\*/i.test(joined);
      const isTip = /\*\*Tip:\*\*/i.test(joined);
      blocks.push(
        <div
          key={`quote-${i}`}
          className={`my-6 rounded-lg border p-4 text-[15px] leading-relaxed ${
            isWarning
              ? 'border-amber-500/25 bg-amber-500/10 text-amber-950 dark:text-amber-200'
              : isTip
              ? 'border-[var(--signal)]/25 bg-[var(--signal-soft)] text-[var(--text)]'
              : 'border-[var(--line)] bg-[var(--soft)]/70 text-[var(--muted)]'
          }`}
        >
          {quoteLines.map((q, qi) => (
            <p key={`ql-${qi}`} className={qi > 0 ? 'mt-2' : ''}>
              {renderInline(q, `ql-${i}-${qi}`)}
            </p>
          ))}
        </div>
      );
      continue;
    }

    // Unordered & Task Lists
    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-4 space-y-2 pl-5 text-[15.5px] leading-relaxed text-[var(--muted)]">
          {items.map((item, li) => {
            const taskMatch = item.match(/^\[(x| )\]\s+(.*)$/i);
            if (taskMatch) {
              const checked = taskMatch[1].toLowerCase() === 'x';
              return (
                <li key={`li-${li}`} className="-ml-5 flex items-start gap-2.5 list-none">
                  <span
                    className={`mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                      checked
                        ? 'border-[var(--signal)] bg-[var(--signal)] text-white'
                        : 'border-[var(--line-strong)] bg-[var(--surface)]'
                    }`}
                  >
                    {checked ? <Check className="h-3 w-3" /> : null}
                  </span>
                  <span className={checked ? 'line-through opacity-75' : ''}>
                    {renderInline(taskMatch[2], `task-${i}-${li}`)}
                  </span>
                </li>
              );
            }
            return (
              <li key={`li-${li}`} className="list-disc marker:text-neutral-400 dark:marker:text-neutral-600">
                {renderInline(item, `ul-${i}-${li}`)}
              </li>
            );
          })}
        </ul>
      );
      continue;
    }

    // Ordered Lists
    if (/^\d+\.\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-4 list-decimal space-y-2 pl-5 text-[15.5px] leading-relaxed text-[var(--muted)] marker:font-mono marker:text-sm marker:text-[var(--subtle)]"
        >
          {items.map((item, li) => (
            <li key={`oli-${li}`}>{renderInline(item, `ol-${i}-${li}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Horizontal Rule
    if (line.trim() === '---') {
      blocks.push(<hr key={`hr-${i}`} className="my-8 border-[var(--line)]" />);
      i++;
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph (gather consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('|') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      lines[i].trim() !== '---'
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-4 text-[15.5px] leading-[1.72] text-[var(--muted)]">
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>
    );
  }

    return blocks;
  }, [content]);

  return <div className="max-w-[72ch]">{blocks}</div>;
});
