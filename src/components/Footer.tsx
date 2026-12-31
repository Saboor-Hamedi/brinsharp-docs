import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { SiteConfig, ViewMode } from '../types/docs';

interface FooterProps {
  config: SiteConfig;
  isAuthenticated: boolean;
  isAdmin: boolean;
  onNavigate: (view: ViewMode) => void;
  onOpenAuth: () => void;
  onOpenExport: () => void;
}

export const Footer = memo(function Footer({
  config,
  isAuthenticated,
  isAdmin,
  onNavigate,
  onOpenAuth,
  onOpenExport,
}: FooterProps) {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--page)]">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-4 px-4 py-8 text-[13px] sm:flex-row sm:items-center sm:px-8 lg:px-12">
        <div className="flex items-center gap-2.5 text-[var(--subtle)]">
          <img
            src={luminaLogo}
            alt="Brinsharp"
            width={18}
            height={18}
            draggable={false}
            className="h-[18px] w-[18px] shrink-0 object-contain opacity-90"
          />
          <span>
            &copy; {new Date().getFullYear()} {config.siteName} · {config.license} Open Source
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium text-[var(--muted)] sm:gap-x-6">
          <a
            href={config.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="lumina-focus-ring inline-flex items-center gap-1 whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
          >
            <span>GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href={`${config.repoUrl}/releases`}
            target="_blank"
            rel="noopener noreferrer"
            className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
          >
            Releases
          </a>
          <button
            type="button"
            onClick={() => onNavigate('docs')}
            className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
          >
            Docs
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shortcuts')}
            className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
          >
            Shortcuts
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
            >
              Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
            >
              Sign in
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={onOpenExport}
                className="lumina-focus-ring whitespace-nowrap rounded transition-colors hover:text-[var(--signal)]"
              >
                Export Data
              </button>
            </>
          )}
        </div>
      </div>
    </footer>
  );
});
