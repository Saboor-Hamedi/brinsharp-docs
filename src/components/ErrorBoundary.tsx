import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function extractReadableError(error: Error): string {
  try {
    const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return `Permission denied while trying to ${parsed.operationType ?? 'access'} ${parsed.path ?? 'data'}.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return error.message || 'An unexpected error occurred.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: extractReadableError(error) };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error boundary caught:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--page)] px-5 text-[var(--text)]">
        <div className="soothing-card w-full max-w-md rounded-2xl p-8 text-center">
          <h1 className="font-display text-xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--signal)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload App</span>
          </button>
        </div>
      </div>
    );
  }
}
