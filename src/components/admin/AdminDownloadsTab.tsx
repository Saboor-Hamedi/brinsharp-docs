import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileDown,
  Monitor,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import {
  DOWNLOAD_PLATFORMS,
  DOWNLOAD_SOURCE_LABELS,
  fetchDownloadAnalytics,
} from '../../lib/downloads';
import { formatDateShort } from '../../lib/exporters';
import type { DownloadEvent, DownloadPlatformId, DownloadStat } from '../../types/docs';
import { OsIcon } from '../home/DownloadSection';

interface AdminDownloadsTabProps {
  onNotify: (message: string) => void;
}

const ALL_PLATFORM_IDS: DownloadPlatformId[] = [
  'macos_dmg',
  'windows_exe',
  'windows_msi',
  'linux_appimage',
  'linux_deb',
];

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const AdminDownloadsTab = memo(function AdminDownloadsTab({
  onNotify,
}: AdminDownloadsTabProps) {
  const [stats, setStats] = useState<DownloadStat[]>([]);
  const [events, setEvents] = useState<DownloadEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState<'all' | DownloadPlatformId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDownloadAnalytics();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not load download analytics.');
      return;
    }
    setStats(res.data.stats);
    setEvents(res.data.events);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const platformRows = useMemo(() => {
    const statMap = new Map(stats.map((s) => [s.platform, s]));
    const rows = ALL_PLATFORM_IDS.map((id) => {
      const meta = DOWNLOAD_PLATFORMS[id];
      const stat = statMap.get(id);
      return {
        platform: id,
        label: meta.label,
        shortLabel: meta.shortLabel,
        os: meta.os,
        fileName: stat?.fileName ?? meta.defaultFile,
        count: stat?.count ?? 0,
        lastVersion: stat?.lastVersion ?? '—',
        updatedAt: stat?.updatedAt ?? null,
      };
    });
    const total = rows.reduce((sum, r) => sum + r.count, 0);
    return {
      total,
      rows: rows
        .map((r) => ({
          ...r,
          share: total > 0 ? Math.round((r.count / total) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count),
    };
  }, [stats]);

  const summary = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let last7Days = 0;
    let signedInCount = 0;
    for (const ev of events) {
      const ts = new Date(ev.createdAt).getTime();
      if (!Number.isNaN(ts) && ts >= sevenDaysAgo) last7Days += 1;
      if (ev.userUid) signedInCount += 1;
    }
    const topPlatform = platformRows.rows[0];
    return {
      total: platformRows.total,
      last7Days,
      topPlatformLabel: topPlatform && topPlatform.count > 0 ? topPlatform.shortLabel : '—',
      topPlatformCount: topPlatform?.count ?? 0,
      signedInCount,
      guestCount: Math.max(0, events.length - signedInCount),
    };
  }, [events, platformRows]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (platformFilter !== 'all' && ev.platform !== platformFilter) return false;
      if (!q) return true;
      const label = DOWNLOAD_PLATFORMS[ev.platform]?.label.toLowerCase() ?? '';
      return (
        label.includes(q) ||
        ev.fileName.toLowerCase().includes(q) ||
        ev.version.toLowerCase().includes(q) ||
        ev.userName.toLowerCase().includes(q)
      );
    });
  }, [events, platformFilter, searchQuery]);

  const handleExportCsv = () => {
    const header = ['Date', 'Platform', 'File', 'Version', 'Source', 'User'].join(',');
    const lines = filteredEvents.map((ev) =>
      [
        escapeCsvCell(ev.createdAt),
        escapeCsvCell(DOWNLOAD_PLATFORMS[ev.platform]?.label ?? ev.platform),
        escapeCsvCell(ev.fileName),
        escapeCsvCell(ev.version),
        escapeCsvCell(DOWNLOAD_SOURCE_LABELS[ev.source] ?? ev.source),
        escapeCsvCell(ev.userName),
      ].join(',')
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brinsharp-app-downloads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredEvents.length} download records to CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            App Downloads
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            Real-time desktop installer download counts across macOS, Windows, and Linux.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="lumina-focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEvents.length === 0}
            className="lumina-focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
          <p className="font-medium">{error}</p>
          <p className="mt-1 opacity-80">
            Make sure the updated <code className="font-mono">firestore.rules</code> (with{' '}
            <code className="font-mono">appDownloadStats</code> and{' '}
            <code className="font-mono">appDownloads</code>) are deployed to Firebase.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-[var(--subtle)]">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Downloads</span>
            <Download className="h-4 w-4 text-[var(--signal)]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            {summary.total.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-[var(--subtle)]">All-time installer clicks</p>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-[var(--subtle)]">
            <span className="text-[11px] font-medium uppercase tracking-wider">Last 7 Days</span>
            <Calendar className="h-4 w-4 text-[var(--signal)]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            {summary.last7Days.toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-[var(--subtle)]">From recent log entries</p>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-[var(--subtle)]">
            <span className="text-[11px] font-medium uppercase tracking-wider">Top Platform</span>
            <Monitor className="h-4 w-4 text-[var(--signal)]" />
          </div>
          <p className="mt-2 truncate font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            {summary.topPlatformLabel}
          </p>
          <p className="mt-1 text-[11px] text-[var(--subtle)]">
            {summary.topPlatformCount.toLocaleString()} downloads
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between text-[var(--subtle)]">
            <span className="text-[11px] font-medium uppercase tracking-wider">Guests vs Members</span>
            <Users className="h-4 w-4 text-[var(--signal)]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            {summary.guestCount} / {summary.signedInCount}
          </p>
          <p className="mt-1 text-[11px] text-[var(--subtle)]">Recent 250 downloads</p>
        </div>
      </div>

      {/* Platform Breakdown Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <div className="border-b border-[var(--line)] px-4 py-3 sm:px-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Downloads by Platform
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--soft)]/45 text-[11px] font-semibold uppercase tracking-wider text-[var(--subtle)]">
                <th className="px-4 py-2.5 sm:px-5">Platform</th>
                <th className="px-4 py-2.5">Installer File</th>
                <th className="px-4 py-2.5">Latest Tag</th>
                <th className="px-4 py-2.5">Share</th>
                <th className="px-4 py-2.5 text-right sm:px-5">Downloads</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {platformRows.rows.map((row) => (
                <tr key={row.platform} className="transition-colors hover:bg-[var(--soft)]/35">
                  <td className="px-4 py-3 font-medium text-[var(--text)] sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <OsIcon os={row.os} className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                      <span>{row.label}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--muted)]">
                    {row.fileName}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--subtle)]">
                    {row.lastVersion}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--soft)]">
                        <div
                          className="h-full rounded-full bg-[var(--signal)] transition-all duration-300"
                          style={{ width: `${row.share}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[var(--subtle)]">
                        {row.share}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-[var(--text)] sm:px-5">
                    {row.count.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Downloads Log Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Recent Download Log ({filteredEvents.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52 sm:flex-none">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--subtle)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter file, version, user..."
                className="lumina-focus-ring w-full rounded-lg border border-[var(--line)] bg-[var(--page)] py-1.5 pl-8 pr-3 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)]"
              />
            </div>
            <select
              aria-label="Filter by platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | DownloadPlatformId)}
              className="lumina-focus-ring rounded-lg border border-[var(--line)] bg-[var(--page)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--signal)]"
            >
              <option value="all">All Platforms</option>
              {ALL_PLATFORM_IDS.map((id) => (
                <option key={id} value={id}>
                  {DOWNLOAD_PLATFORMS[id].shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--muted)]">
            Loading download records...
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="p-10 text-center">
            <Download className="mx-auto h-6 w-6 text-[var(--subtle)] opacity-60" />
            <p className="mt-2.5 text-sm font-medium text-[var(--text)]">
              No downloads recorded yet
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Clicks on any desktop download button will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--soft)]/45 text-[11px] font-semibold uppercase tracking-wider text-[var(--subtle)]">
                  <th className="px-4 py-2.5 sm:px-5">Date</th>
                  <th className="px-4 py-2.5">Platform</th>
                  <th className="px-4 py-2.5">File</th>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5 sm:px-5">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredEvents.map((ev) => {
                  const meta = DOWNLOAD_PLATFORMS[ev.platform];
                  return (
                    <tr key={ev.id} className="transition-colors hover:bg-[var(--soft)]/35">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[var(--subtle)] sm:px-5">
                        {formatDateShort(ev.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-[var(--text)]">
                        <div className="flex items-center gap-2">
                          {meta && <OsIcon os={meta.os} className="h-3.5 w-3.5 text-[var(--muted)]" />}
                          <span>{meta?.shortLabel ?? ev.platform}</span>
                        </div>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-2.5 font-mono text-[11px] text-[var(--muted)]">
                        {ev.fileName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[var(--text)]">
                        {ev.version}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[var(--muted)]">
                        {DOWNLOAD_SOURCE_LABELS[ev.source] ?? ev.source}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 sm:px-5">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            ev.userUid
                              ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
                              : 'bg-[var(--soft)] text-[var(--muted)]'
                          }`}
                        >
                          {ev.userName}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
});
