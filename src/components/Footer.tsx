import { ArrowUpRight } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { SiteConfig, ViewMode } from '../types/docs';

interface FooterProps {
  config: SiteConfig;
  onNavigate: (view: ViewMode) => void;
  onOpenExport: () => void;
}

export function Footer({ config, onNavigate, onOpenExport }: FooterProps) {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--page)]">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-5 px-5 py-8 text-[13.5px] sm:px-8 lg:px-12">
        <div className="flex items-center gap-2.5 text-[var(--subtle)]">
          <img
            src={luminaLogo}
            alt="Lumina"
            width={18}
            height={18}
            draggable={false}
            className="h-[18px] w-[18px] shrink-0 object-contain opacity-90"
          />
          <span>
            &copy; {new Date().getFullYear()} {config.siteName} · {config.license} Open Source
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-medium text-[var(--muted)]">
          <a
            href={config.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            <span>GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <a
            href={`${config.repoUrl}/releases`}
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            Releases
          </a>
          <button
            type="button"
            onClick={() => onNavigate('docs')}
            className="whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            Docs
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shortcuts')}
            className="whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            Shortcuts
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="whitespace-nowrap transition-colors hover:text-[var(--signal)]"
          >
            Export Data
          </button>
        </div>
      </div>
    </footer>
  );
}
