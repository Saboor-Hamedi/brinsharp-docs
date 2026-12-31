import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  LayoutDashboard,
  LogOut,
  PenSquare,
  Shield,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { getInitials } from '../lib/auth';
import { SafeUser, ViewMode } from '../types/docs';

interface ProfileDropdownProps {
  user: SafeUser;
  activeView: ViewMode;
  onNavigate: (view: ViewMode) => void;
  onNewPost: () => void;
  onLogout: () => void;
}

export function ProfileDropdown({
  user,
  activeView,
  onNavigate,
  onNewPost,
  onLogout,
}: ProfileDropdownProps) {
  const [open, setOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const isAdmin = user.accessRole === 'admin';
  const showInstall = !isInstalled && (isInstallable || isIOS);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = (action: () => void) => {
    setOpen(false);
    action();
  };

  const handleInstallClick = () => {
    setOpen(false);
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Open profile menu"
          title={user.name}
          className="lumina-focus-ring inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] pl-1.5 pr-2 text-[13px] font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] sm:pr-2.5"
        >
          <span
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-[#10141c]"
            style={{ backgroundColor: user.accentColor }}
          >
            {getInitials(user.name)}
          </span>
          <span className="hidden max-w-[88px] truncate sm:inline">
            {user.name.split(' ')[0]}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--muted)] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="Account menu"
            className="lumina-popover-enter absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] shadow-xl backdrop-blur-xl"
          >
            {/* User Identity Header */}
            <div className="flex items-center gap-3 border-b border-[var(--line)] px-3.5 py-3">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-mono text-xs font-bold text-[#10141c]"
                style={{ backgroundColor: user.accentColor }}
              >
                {getInitials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[13px] font-semibold text-[var(--text)]">
                    {user.name}
                  </p>
                  {isAdmin && (
                    <span className="shrink-0 rounded-md bg-[var(--signal-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--signal)]">
                      Admin
                    </span>
                  )}
                </div>
                <p className="truncate text-[11.5px] text-[var(--subtle)]">{user.email}</p>
              </div>
            </div>

            {/* Primary Navigation & Admin Actions */}
            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleSelect(() => onNavigate('dashboard'))}
                className={`lumina-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                  activeView === 'dashboard'
                    ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
                    : 'text-[var(--text)] hover:bg-[var(--soft)]'
                }`}
              >
                <LayoutDashboard className="h-4 w-4 shrink-0 opacity-80" />
                <span>Dashboard</span>
              </button>

              {isAdmin && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelect(() => onNavigate('admin'))}
                    className={`lumina-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                      activeView === 'admin'
                        ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
                        : 'text-[var(--text)] hover:bg-[var(--soft)]'
                    }`}
                  >
                    <Shield className="h-4 w-4 shrink-0 opacity-80" />
                    <span>Admin Console</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelect(onNewPost)}
                    className="lumina-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--soft)]"
                  >
                    <PenSquare className="h-4 w-4 shrink-0 text-[var(--signal)]" />
                    <span>New Post</span>
                  </button>
                </>
              )}

              {showInstall && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleInstallClick}
                  className="lumina-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--soft)]"
                >
                  <Download className="h-4 w-4 shrink-0 opacity-80" />
                  <span>Install App</span>
                </button>
              )}
            </div>

            {/* Session Actions */}
            <div className="border-t border-[var(--line)] p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleSelect(onLogout)}
                className="lumina-focus-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium text-[var(--muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-base font-semibold text-[var(--text)]">
                Install on iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              <br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-full bg-[var(--signal)] py-2 text-xs font-semibold text-white hover:bg-[var(--signal-hot)]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
