import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileArchive,
  FileCode,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  buildExportBundle,
  computeWordCount,
  exportAllAsCsv,
  exportAllAsHtmlHandbook,
  exportAllAsJson,
  exportAllAsMarkdownBundle,
  exportAllAsZip,
  parseAndValidateImport,
} from '../lib/exporters';
import { DocCategory, DocPost, SiteConfig, ThemeMode } from '../types/docs';
import { ConfirmDialog } from './ConfirmDialog';
import { ToggleSwitch } from './ToggleSwitch';

interface ExportCenterProps {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  currentTheme: ThemeMode;
  onImportPosts: (
    posts: DocPost[],
    categories: DocCategory[] | undefined,
    mode: 'merge' | 'replace'
  ) => void;
  onResetDefaults: () => void;
  onNotify: (message: string) => void;
}

export function ExportCenter({
  posts,
  categories,
  config,
  currentTheme,
  onImportPosts,
  onResetDefaults,
  onNotify,
}: ExportCenterProps) {
  const [includeUnpublished, setIncludeUnpublished] = useState(true);
  const [htmlTheme, setHtmlTheme] = useState<ThemeMode>(currentTheme);
  const [zipLoading, setZipLoading] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    posts: DocPost[];
    categories?: DocCategory[];
    fileName: string;
  } | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportPosts = useMemo(
    () =>
      includeUnpublished
        ? posts
        : posts.filter((p) => p.status === 'published'),
    [posts, includeUnpublished]
  );

  const totalWords = useMemo(
    () => exportPosts.reduce((sum, p) => sum + computeWordCount(p.content), 0),
    [exportPosts]
  );

  const handleCopyJson = async () => {
    try {
      const bundle = buildExportBundle(exportPosts, categories, config);
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setCopiedJson(true);
      onNotify('Copied full JSON archive to clipboard.');
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      onNotify('Clipboard access was denied.');
    }
  };

  const handleZipDownload = async () => {
    setZipLoading(true);
    try {
      await exportAllAsZip(exportPosts, categories, config);
      onNotify(`Exported ${exportPosts.length} posts to ZIP archive.`);
    } finally {
      setZipLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseAndValidateImport(text);
      if (!result.valid) {
        setImportError(result.error ?? 'Invalid JSON file.');
        return;
      }
      setPendingImport({
        posts: result.posts,
        categories: result.categories,
        fileName: file.name,
      });
    } catch {
      setImportError('Failed to read the selected file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const exportOptions = [
    {
      id: 'zip',
      title: 'Complete ZIP Archive (.zip)',
      description:
        'Organized category folders containing frontmatter Markdown files, INDEX.md, inventory.csv, and full brinsharp-docs-backup.json.',
      icon: FileArchive,
      actionLabel: zipLoading ? 'Packaging...' : 'Download ZIP',
      onClick: handleZipDownload,
    },
    {
      id: 'json',
      title: 'Full JSON Backup (.json)',
      description:
        'Complete portable archive including schema version, site configuration, categories, and every post payload for instant restore.',
      icon: FileJson,
      actionLabel: 'Download JSON',
      onClick: () => {
        exportAllAsJson(exportPosts, categories, config);
        onNotify(`Exported ${exportPosts.length} posts as JSON.`);
      },
      secondary: {
        label: copiedJson ? 'Copied' : 'Copy JSON',
        icon: copiedJson ? Check : Copy,
        onClick: handleCopyJson,
      },
    },
    {
      id: 'md',
      title: 'Combined Markdown Handbook (.md)',
      description:
        'Single CommonMark document with an auto-generated table of contents and all articles separated by clean section markers.',
      icon: FileText,
      actionLabel: 'Download .md',
      onClick: () => {
        exportAllAsMarkdownBundle(exportPosts, categories, config);
        onNotify(`Exported combined Markdown handbook.`);
      },
    },
    {
      id: 'html',
      title: 'Self-Contained HTML Handbook (.html)',
      description:
        'Standalone offline web page with embedded stylesheet, clean typography, TOC anchors, and print media styling.',
      icon: FileCode,
      actionLabel: 'Download HTML',
      onClick: () => {
        exportAllAsHtmlHandbook(exportPosts, categories, config, htmlTheme);
        onNotify(`Exported ${htmlTheme}-themed HTML handbook.`);
      },
    },
    {
      id: 'csv',
      title: 'Spreadsheet Inventory (.csv)',
      description:
        'RFC-4180 escaped CSV listing slugs, categories, statuses, word counts, read times, tags, authors, and timestamps.',
      icon: FileSpreadsheet,
      actionLabel: 'Download CSV',
      onClick: () => {
        exportAllAsCsv(exportPosts, categories);
        onNotify(`Exported CSV inventory (${exportPosts.length} rows).`);
      },
    },
    {
      id: 'print',
      title: 'Print / Save as PDF',
      description:
        'Opens the browser print dialog using the clean monochrome documentation print stylesheet. Use inside Docs for single-article PDFs.',
      icon: Printer,
      actionLabel: 'Open Print View',
      onClick: () => window.print(),
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Scope Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Export Scope
          </h2>
          <p className="tabular-nums mt-0.5 text-xs text-[var(--subtle)]">
            {exportPosts.length} documents · {totalWords.toLocaleString()} total words · {categories.length} categories
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <ToggleSwitch
            checked={includeUnpublished}
            onChange={setIncludeUnpublished}
            label="Include drafts & archived"
          />

          <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:flex sm:w-auto">
            <button
              type="button"
              onClick={() => setHtmlTheme('light')}
              className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                htmlTheme === 'light'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Light HTML
            </button>
            <button
              type="button"
              onClick={() => setHtmlTheme('dark')}
              className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                htmlTheme === 'dark'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Dark HTML
            </button>
          </div>
        </div>
      </div>

      {/* Export Grid */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
        {exportOptions.map((opt) => {
          const Icon = opt.icon;
          return (
            <div
              key={opt.id}
              className="lumina-card-hover flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-[var(--signal)]" />
                  <h3 className="font-display text-sm font-semibold text-[var(--text)]">
                    {opt.title}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                  {opt.description}
                </p>
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  disabled={exportPosts.length === 0 || (opt.id === 'zip' && zipLoading)}
                  onClick={opt.onClick}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:w-auto"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{opt.actionLabel}</span>
                </button>
                {opt.secondary && (
                  <button
                    type="button"
                    disabled={exportPosts.length === 0}
                    onClick={opt.secondary.onClick}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--soft)] px-3 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)] sm:min-h-0 sm:w-auto"
                  >
                    <opt.secondary.icon className="h-3.5 w-3.5" />
                    <span>{opt.secondary.label}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Import / Restore Section */}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 lg:col-span-2">
          <h3 className="font-display text-sm font-semibold text-[var(--text)]">
            Import JSON Backup
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Restore a previously exported <code className="font-mono">.json</code> archive. Files are schema-validated before touching your workspace.
          </p>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <div className="grid w-full grid-cols-2 items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                  importMode === 'merge'
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                Merge by ID
              </button>
              <button
                type="button"
                onClick={() => setImportMode('replace')}
                className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                  importMode === 'replace'
                    ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                Replace All
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--soft)] px-3.5 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)] sm:min-h-0 sm:w-auto"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Choose JSON File</span>
            </button>
          </div>

          {importError && (
            <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
              {importError}
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--text)]">
              Sync from GitHub brain/
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Pull every live guide from <code className="font-mono">Saboor-Hamedi/lumina/tree/master/brain</code> into Firestore and remove stale docs not in <code className="font-mono">brain/</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetDialogOpen(true)}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/5 px-3.5 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400 sm:min-h-0 sm:w-auto sm:self-start"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Sync &amp; Clean Database</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Confirm JSON Import"
        description={
          pendingImport
            ? `Found ${pendingImport.posts.length} valid documentation posts in "${pendingImport.fileName}". Mode: ${
                importMode === 'replace'
                  ? 'Replace all existing posts.'
                  : 'Merge into existing posts by ID.'
              }`
            : ''
        }
        confirmLabel={importMode === 'replace' ? 'Replace All Posts' : 'Merge Posts'}
        destructive={importMode === 'replace'}
        onConfirm={() => {
          if (pendingImport) {
            onImportPosts(pendingImport.posts, pendingImport.categories, importMode);
            onNotify(`Imported ${pendingImport.posts.length} posts (${importMode}).`);
          }
          setPendingImport(null);
        }}
        onCancel={() => setPendingImport(null)}
      />

      <ConfirmDialog
        open={resetDialogOpen}
        title="Sync docs from GitHub brain/?"
        description="This fetches all live Markdown files from Saboor-Hamedi/lumina/tree/master/brain, writes them to Firestore, and deletes any stale docs no longer in brain/. Export a JSON backup first if you have custom posts to keep."
        confirmLabel="Sync & Clean"
        destructive
        onConfirm={() => {
          onResetDefaults();
          setResetDialogOpen(false);
        }}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
