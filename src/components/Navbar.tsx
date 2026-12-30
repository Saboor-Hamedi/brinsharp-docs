import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { getInitials } from '../lib/auth';
import { AuthMode, SafeUser, ThemeMode, ViewMode } from '../types/docs';
import { PWAInstallButton } from './PWAControls';

interface NavbarProps {
  activeView: ViewMode;
  user: SafeUser | null;
  onNavigate: (view: ViewMode) => void;
  onOpenAuth: (mode: AuthMode) => void;
  onJumpToDownload: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNewPost: () => void;
}

const NAV_ITEMS: { id: ViewMode; label: string }[] = [
  { id: 'home', label: 'Overview' },
  { id: 'docs', label: 'Docs' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'admin', label: 'Admin' },
];

export function Navbar({
  activeView,
  user,
  onNavigate,
  onOpenAuth,
  onJumpToDownload,
  theme,
  onToggleTheme,
  onNewPost,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: ViewMode) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[var(--page)]/82 backdrop-blur-lg">
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between gap-8 px-5 sm:px-8 lg:px-12">
        {/* Zone 1: Lumina crystalline app icon only (wordmark removed per focus request) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="Lumina Home"
          title="Lumina Home"
          className="group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <img
            src={luminaLogo}
            alt="Lumina"
            width={28}
            height={28}
            draggable={false}
            className="h-7 w-7 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105"
          />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative whitespace-nowrap shrink-0 rounded px-1 py-1 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] ${
                  isActive
                    ? 'text-[var(--text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-0.5 h-[2px] rounded-full bg-[var(--signal)]"
                  />
                )}
              </button>
            );
          })}
          {user && (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className={`relative whitespace-nowrap shrink-0 rounded px-1 py-1 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] ${
                activeView === 'dashboard'
                  ? 'text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Dashboard
              {activeView === 'dashboard' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1 -bottom-0.5 h-[2px] rounded-full bg-[var(--signal)]"
                />
              )}
            </button>
          )}
        </nav>

        {/* Zone 3: PWA Install + Animated Theme toggle + Account / CTA */}
        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-all hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
          >
            <span key={theme} className="lumina-theme-icon inline-flex">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              title={`${user.name} — Open Dashboard`}
              aria-label="Open account dashboard"
              className="hidden h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] pl-1.5 pr-3 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] sm:inline-flex"
            >
              <span
                className="grid h-6 w-6 place-items-center rounded-full font-mono text-[10px] font-bold text-[#10141c]"
                style={{ backgroundColor: user.accentColor }}
              >
                {getInitials(user.name)}
              </span>
              <span className="max-w-[96px] truncate">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenAuth('login');
                setMobileOpen(false);
              }}
              className="hidden sm:inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)]"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              activeView === 'admin' || activeView === 'dashboard'
                ? onNewPost()
                : onJumpToDownload()
            }
            className="hidden sm:inline-flex h-9 whitespace-nowrap shrink-0 items-center justify-center rounded-full bg-[var(--signal)] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
          >
            {activeView === 'admin' || activeView === 'dashboard' ? 'New Post' : 'Download'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lumina-popover-enter border-t border-[var(--line)] bg-[var(--page)] px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium ${
                    isActive
                      ? 'bg-[var(--soft)] text-[var(--text)]'
                      : 'text-[var(--muted)] hover:bg-[var(--soft)]/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {user ? (
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className={`flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-left text-sm font-medium ${
                  activeView === 'dashboard'
                    ? 'bg-[var(--soft)] text-[var(--text)]'
                    : 'text-[var(--muted)] hover:bg-[var(--soft)]/60'
                }`}
              >
                <span
                  className="grid h-5 w-5 place-items-center rounded-full font-mono text-[9px] font-bold text-[#10141c]"
                  style={{ backgroundColor: user.accentColor }}
                >
                  {getInitials(user.name)}
                </span>
                <span>Dashboard ({user.name.split(' ')[0]})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-left text-sm font-medium text-[var(--signal)] hover:bg-[var(--soft)]/60"
              >
                Sign in / Register
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                if (activeView === 'admin' || activeView === 'dashboard') onNewPost();
                else onJumpToDownload();
              }}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-full bg-[var(--signal)] px-5 text-sm font-semibold text-white"
            >
              {activeView === 'admin' || activeView === 'dashboard' ? 'New Post' : 'Download'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
