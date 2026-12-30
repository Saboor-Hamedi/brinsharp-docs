import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import luminaLogo from '../assets/images/lumina-logo.png';
import { getInitials } from '../lib/auth';
import { AuthMode, SafeUser, ThemeMode, ViewMode } from '../types/docs';
import { PWAInstallButton } from './PWAControls';

interface NavbarProps {
  activeView: ViewMode;
  user: SafeUser | null;
  onNavigate: (view: ViewMode) => void;
  onOpenAuth: (mode: AuthMode) => void;
  onOpenSearch: () => void;
  onJumpToDownload: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNewPost: () => void;
}

const PUBLIC_NAV_ITEMS: { id: ViewMode; label: string }[] = [
  { id: 'home', label: 'Overview' },
  { id: 'docs', label: 'Docs' },
  { id: 'shortcuts', label: 'Shortcuts' },
];

export const Navbar = memo(function Navbar({
  activeView,
  user,
  onNavigate,
  onOpenAuth,
  onOpenSearch,
  onJumpToDownload,
  theme,
  onToggleTheme,
  onNewPost,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const isAdmin = user?.accessRole === 'admin';

  const navItems = useMemo<{ id: ViewMode; label: string }[]>(
    () => [
      ...PUBLIC_NAV_ITEMS,
      ...(user ? [{ id: 'dashboard' as ViewMode, label: 'Dashboard' }] : []),
      ...(isAdmin ? [{ id: 'admin' as ViewMode, label: 'Admin' }] : []),
    ],
    [user, isAdmin]
  );

  // Toggle frosted elevation directly on the DOM node (zero re-renders on scroll)
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let ticking = false;
    const sync = () => {
      header.classList.toggle('lumina-header-scrolled', window.scrollY > 14);
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(sync);
      }
    };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleNav = (view: ViewMode) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const showNewPost = isAdmin && (activeView === 'admin' || activeView === 'dashboard');

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-[var(--line)]/70 bg-[var(--page)]/78 backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-200"
    >
      <div className="mx-auto flex h-[60px] max-w-[1360px] items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-8 lg:px-12">
        {/* Zone 1: Lumina crystalline app icon only */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="Lumina Home"
          title="Lumina Home"
          className="lumina-focus-ring group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--soft)]"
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
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex lg:gap-8">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`lumina-focus-ring group relative shrink-0 whitespace-nowrap rounded px-1 py-1.5 text-[14px] font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--text)]'
                    : 'text-[var(--muted)] hover:text-[var(--text)]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-[var(--signal)] transition-all duration-200 ${
                    isActive
                      ? 'scale-x-100 opacity-100'
                      : 'scale-x-0 opacity-0 group-hover:scale-x-75 group-hover:opacity-45'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search, PWA, Theme, Account & Primary Action */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search documentation"
            title="Search docs (Ctrl+K)"
            className="lumina-focus-ring inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] lg:px-3"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden text-xs lg:inline">Search</span>
            <kbd className="hidden rounded border border-[var(--line)] bg-[var(--soft)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--subtle)] lg:inline">
              ⌘K
            </kbd>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="lumina-focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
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
              className="lumina-focus-ring hidden h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] pl-1.5 pr-3 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] sm:inline-flex"
            >
              <span
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-[#10141c]"
                style={{ backgroundColor: user.accentColor }}
              >
                {getInitials(user.name)}
              </span>
              <span className="max-w-[88px] truncate">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenAuth('login');
                setMobileOpen(false);
              }}
              className="lumina-focus-ring hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] sm:inline-flex"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={() => (showNewPost ? onNewPost() : onJumpToDownload())}
            className="lumina-focus-ring hidden h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[var(--signal)] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] sm:inline-flex"
          >
            {showNewPost ? 'New Post' : 'Download'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lumina-focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lumina-popover-enter border-t border-[var(--line)] bg-[var(--page)]/96 px-4 py-4 backdrop-blur-xl sm:px-6 md:hidden">
          {user && (
            <div className="mb-3 flex items-center gap-3 border-b border-[var(--line)] pb-3">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold text-[#10141c]"
                style={{ backgroundColor: user.accentColor }}
              >
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text)]">{user.name}</p>
                <p className="truncate text-xs text-[var(--subtle)]">{user.email}</p>
              </div>
            </div>
          )}

          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
                      : 'text-[var(--muted)] hover:bg-[var(--soft)]/70 hover:text-[var(--text)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="text-[11px] font-medium opacity-80">Current</span>
                  )}
                </button>
              );
            })}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="flex min-h-[44px] items-center rounded-xl px-3.5 text-left text-sm font-medium text-[var(--signal)] hover:bg-[var(--soft)]/70"
              >
                Sign in / Register
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                if (showNewPost) onNewPost();
                else onJumpToDownload();
              }}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-full bg-[var(--signal)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
            >
              {showNewPost ? 'New Post' : 'Download Lumina'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
});
