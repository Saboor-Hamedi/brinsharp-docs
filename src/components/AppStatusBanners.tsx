import { AlertTriangle, RefreshCw } from 'lucide-react';

export function ViewSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-5 py-12 sm:px-8" aria-busy="true">
      <div className="lumina-skeleton h-8 w-56 rounded-xl" />
      <div className="lumina-skeleton h-4 w-80 max-w-full rounded-lg opacity-75" />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="lumina-skeleton h-28 rounded-2xl" />
        <div className="lumina-skeleton h-28 rounded-2xl" />
        <div className="lumina-skeleton h-28 rounded-2xl" />
      </div>
      <div className="lumina-skeleton h-64 rounded-2xl opacity-70" />
    </div>
  );
}

export function DocsLoadBanner({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div
      role="alert"
      className="no-print border-b border-amber-500/25 bg-amber-500/10 px-4 py-2.5 sm:px-8"
    >
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{message}</span>
        </span>
        <button
          type="button"
          disabled={retrying}
          onClick={onRetry}
          className="lumina-focus-ring inline-flex items-center gap-1.5 rounded-lg border border-amber-600/30 bg-amber-500/15 px-3 py-1 text-[11.5px] font-semibold transition-colors hover:bg-amber-500/25 disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${retrying ? 'animate-spin' : ''}`} />
          <span>{retrying ? 'Retrying…' : 'Retry'}</span>
        </button>
      </div>
    </div>
  );
}
