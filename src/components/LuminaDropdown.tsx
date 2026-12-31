import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  swatch?: string;
  section?: string;
  keywords?: string;
  icon?: React.ReactNode;
  dir?: 'ltr' | 'rtl';
}

export interface DropdownPalette {
  surface: string;
  border: string;
  borderStrong: string;
  hover: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  accentSoft: string;
  inputBg: string;
}

interface LuminaDropdownProps<T extends string = string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  align?: 'left' | 'right';
  size?: 'xs' | 'sm' | 'md';
  variant?: 'default' | 'ghost' | 'pill' | 'inline';
  fullWidth?: boolean;
  leading?: React.ReactNode;
  triggerLabel?: React.ReactNode;
  menuWidth?: number;
  maxMenuHeight?: number;
  palette?: DropdownPalette;
  className?: string;
  disabled?: boolean;
}

export function LuminaDropdown<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = 'Select…',
  searchPlaceholder = 'Filter options…',
  searchable,
  align = 'left',
  size = 'sm',
  variant = 'default',
  fullWidth = false,
  leading,
  triggerLabel,
  menuWidth,
  maxMenuHeight = 276,
  palette,
  className = '',
  disabled = false,
}: LuminaDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    placement: 'bottom' | 'top';
  }>({ top: 0, left: 0, width: 200, placement: 'bottom' });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const showSearch = searchable ?? options.length > 6;
  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    const tokens = q.split(/\s+/).filter(Boolean);
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.description ?? ''} ${opt.badge ?? ''} ${opt.keywords ?? ''} ${opt.value}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const selIdx = filtered.findIndex((o) => o.value === value);
    setActiveIdx(selIdx >= 0 ? selIdx : 0);
    if (showSearch) {
      requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (open) setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const el = itemRefs.current[activeIdx];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx, open]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = window.innerHeight;
      const targetW = Math.max(menuWidth ?? rect.width, 196);
      const clampedW = Math.min(targetW, vw - 16);

      const spaceBelow = vh - rect.bottom - 12;
      const estimatedH = Math.min(
        maxMenuHeight + (showSearch ? 44 : 14),
        options.length * 32 + (showSearch ? 52 : 20)
      );
      const placement: 'bottom' | 'top' =
        spaceBelow < estimatedH && rect.top > spaceBelow ? 'top' : 'bottom';

      const top =
        placement === 'bottom'
          ? Math.round(rect.bottom + 6)
          : Math.round(Math.max(8, rect.top - estimatedH - 6));

      let left = align === 'right' ? rect.right - clampedW : rect.left;
      left = Math.max(8, Math.min(left, vw - clampedW - 8));

      setCoords({ top, left: Math.round(left), width: Math.round(clampedW), placement });
    };

    updatePos();
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [open, align, menuWidth, maxMenuHeight, options.length, showSearch]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        onChange(filtered[activeIdx].value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, filtered, activeIdx, onChange]);

  const sizeClass =
    size === 'xs'
      ? variant === 'inline'
        ? 'min-h-[34px] sm:min-h-0 sm:h-[22px] px-1.5 text-xs sm:text-[11px] gap-1.5'
        : 'h-[34px] sm:h-[22px] px-2 sm:px-1.5 text-xs sm:text-[11px] gap-1.5'
      : size === 'md'
      ? 'h-[42px] sm:h-[36px] px-3 text-sm sm:text-[13px] gap-2'
      : variant === 'inline' || variant === 'ghost'
      ? 'h-[36px] sm:h-[30px] px-2.5 text-xs gap-1.5'
      : 'h-[42px] sm:h-[30px] px-3 sm:px-2.5 text-xs gap-1.5';

  const variantClass =
    variant === 'ghost'
      ? 'border border-transparent bg-transparent hover:bg-[var(--soft)]'
      : variant === 'pill'
      ? 'rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]'
      : variant === 'inline'
      ? 'border border-transparent bg-transparent hover:bg-[var(--soft)] px-1.5'
      : 'rounded-[7px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]';

  const customTriggerStyle: React.CSSProperties | undefined = palette
    ? {
        backgroundColor:
          variant === 'ghost' || variant === 'inline'
            ? open
              ? palette.hover
              : 'transparent'
            : palette.surface,
        borderColor:
          variant === 'ghost' || variant === 'inline'
            ? open
              ? palette.border
              : 'transparent'
            : open
            ? palette.accent
            : palette.border,
        color: palette.text,
      }
    : open && variant !== 'ghost' && variant !== 'inline'
    ? { borderColor: 'var(--signal)' }
    : undefined;

  // Group options cleanly by optional `section` header
  let lastSection: string | undefined = undefined;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        style={customTriggerStyle}
        className={`inline-flex shrink-0 items-center justify-between transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
          variant === 'pill' ? 'rounded-full' : 'rounded-[6px]'
        } ${fullWidth ? 'w-full' : ''} ${sizeClass} ${variantClass} ${className}`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {leading}
          {selected?.swatch && !triggerLabel && (
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
              style={{ backgroundColor: selected.swatch }}
            />
          )}
          {selected?.icon && !triggerLabel && (
            <span className="shrink-0 flex items-center">{selected.icon}</span>
          )}
          <span className="truncate font-medium">
            {triggerLabel ?? selected?.label ?? placeholder}
          </span>
          {selected?.badge && !triggerLabel && (
            <span
              className="shrink-0 font-mono text-[10px] opacity-65"
              style={palette ? { color: palette.faint } : undefined}
            >
              {selected.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          style={{ color: palette ? palette.faint : 'var(--subtle)' }}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            className="lumina-popover-enter fixed z-[100000] flex flex-col gap-1 overflow-hidden rounded-[10px] border p-[5px]"
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
              backgroundColor: palette ? palette.surface : 'var(--surface)',
              borderColor: palette ? palette.borderStrong : 'var(--line-strong)',
              color: palette ? palette.text : 'var(--text)',
              boxShadow:
                '0 14px 36px rgba(0, 0, 0, 0.24), 0 2px 8px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
            }}
          >
            {showSearch && (
              <div
                className="mb-0.5 flex h-[38px] shrink-0 items-center gap-1.5 rounded-[6px] border px-2.5 sm:h-[28px] sm:px-2"
                style={{
                  backgroundColor: palette ? palette.inputBg : 'var(--soft)',
                  borderColor: palette ? palette.border : 'var(--line)',
                }}
              >
                <Search
                  className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3"
                  style={{ color: palette ? palette.faint : 'var(--subtle)' }}
                />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-base focus:outline-none sm:text-[11.5px]"
                  style={{ color: palette ? palette.text : 'var(--text)' }}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery('')}
                    className="rounded p-0.5 opacity-60 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <div
              className="flex flex-col gap-[2px] overflow-y-auto"
              style={{ maxHeight: maxMenuHeight }}
            >
              {filtered.length === 0 ? (
                <div
                  className="px-2.5 py-4 text-center text-[11.5px]"
                  style={{ color: palette ? palette.faint : 'var(--subtle)' }}
                >
                  No matches found
                </div>
              ) : (
                filtered.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isFocused = idx === activeIdx;
                  const showSectionHeader =
                    opt.section && opt.section !== lastSection && !query.trim();
                  lastSection = opt.section;

                  return (
                    <React.Fragment key={opt.value}>
                      {showSectionHeader && (
                        <div
                          className={`px-2 pt-2 pb-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] ${
                            idx === 0 ? 'pt-1' : ''
                          }`}
                          style={{ color: palette ? palette.faint : 'var(--subtle)' }}
                        >
                          {opt.section}
                        </div>
                      )}
                      <button
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                          triggerRef.current?.focus();
                        }}
                        className="flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors duration-100 sm:min-h-0 sm:px-2 sm:py-[6px]"
                        style={{
                          backgroundColor: isSelected
                            ? palette
                              ? palette.accentSoft
                              : 'var(--signal-soft)'
                            : isFocused
                            ? palette
                              ? palette.hover
                              : 'var(--soft)'
                            : 'transparent',
                          color: isSelected
                            ? palette
                              ? palette.accent
                              : 'var(--signal)'
                            : palette
                            ? palette.text
                            : 'var(--text)',
                        }}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {opt.swatch && (
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15 dark:ring-white/20"
                              style={{ backgroundColor: opt.swatch }}
                            />
                          )}
                          {opt.icon && (
                            <span className="flex shrink-0 items-center">{opt.icon}</span>
                          )}
                          <span className="flex min-w-0 flex-col">
                            <span
                              dir={opt.dir}
                              className="truncate text-[12px] font-medium leading-tight"
                            >
                              {opt.label}
                            </span>
                            {opt.description && (
                              <span
                                className="truncate text-[10.5px] leading-tight mt-0.5"
                                style={{
                                  color: palette ? palette.muted : 'var(--subtle)',
                                }}
                              >
                                {opt.description}
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-1.5">
                          {opt.badge && (
                            <span
                              className="font-mono text-[10px] font-medium"
                              style={{
                                color: isSelected
                                  ? palette
                                    ? palette.accent
                                    : 'var(--signal)'
                                  : palette
                                  ? palette.faint
                                  : 'var(--subtle)',
                              }}
                            >
                              {opt.badge}
                            </span>
                          )}
                          {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
