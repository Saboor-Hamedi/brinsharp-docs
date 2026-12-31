import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Upload } from 'lucide-react';
import {
  AppBackdropConfig,
  BACKDROP_LIMITS,
  COVER_WALLPAPERS,
  DEFAULT_APP_BACKDROP,
} from '../../data/luminaWallpapers';

interface PreviewBackdropPopoverProps {
  backdrop: AppBackdropConfig;
  onChange: (updater: (prev: AppBackdropConfig) => AppBackdropConfig) => void;
  onPresetSelected?: (presetId: string) => void;
}

export function PreviewBackdropPopover({
  backdrop,
  onChange,
  onPresetSelected,
}: PreviewBackdropPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleUpload = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      onChange((prev) => ({ ...prev, enabled: true, customImage: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-medium transition-colors ${
          backdrop.enabled
            ? 'border-[var(--signal)]/50 bg-[var(--signal-soft)] text-[var(--signal)]'
            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--line-strong)]'
        }`}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        <span>Backdrop</span>
      </button>

      {open && (
        <div
          className="lumina-popover-enter fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto top-auto sm:top-[calc(100%+8px)] z-50 sm:w-[320px] rounded-[12px] border p-3.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line-strong)',
            color: 'var(--text)',
            boxShadow: '0 22px 54px rgba(0,0,0,0.28)',
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-display text-xs font-semibold">Studio Backdrop</span>
            <button
              type="button"
              onClick={() => onChange((p) => ({ ...p, enabled: !p.enabled }))}
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${
                backdrop.enabled
                  ? 'bg-[var(--signal)] text-white'
                  : 'bg-[var(--soft)] text-[var(--muted)]'
              }`}
            >
              {backdrop.enabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="grid max-h-[172px] grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
            {COVER_WALLPAPERS.map((wp) => {
              const selected = !backdrop.customImage && backdrop.presetId === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  title={wp.label}
                  onClick={() => {
                    onChange((p) => ({
                      ...p,
                      enabled: true,
                      presetId: wp.id,
                      customImage: null,
                    }));
                    onPresetSelected?.(wp.id);
                  }}
                  className={`relative h-[40px] overflow-hidden rounded-[6px] border-2 transition-transform hover:scale-[1.04] ${
                    selected ? 'border-[var(--signal)]' : 'border-transparent'
                  }`}
                >
                  <img
                    src={wp.value}
                    alt={wp.label}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2 border-t border-[var(--line)] pt-3 text-[11px]">
            {[
              { key: 'padding' as const, label: 'Padding', unit: 'px', limits: BACKDROP_LIMITS.padding },
              { key: 'borderRadius' as const, label: 'Radius', unit: 'px', limits: BACKDROP_LIMITS.borderRadius },
              { key: 'blur' as const, label: 'Blur', unit: 'px', limits: BACKDROP_LIMITS.blur },
              { key: 'dim' as const, label: 'Dim', unit: '%', limits: BACKDROP_LIMITS.dim },
            ].map((ctrl) => (
              <label key={ctrl.key} className="grid grid-cols-[58px_1fr_34px] items-center gap-2">
                <span className="text-[var(--muted)]">{ctrl.label}</span>
                <input
                  type="range"
                  min={ctrl.limits.min}
                  max={ctrl.limits.max}
                  step={ctrl.limits.step}
                  value={backdrop[ctrl.key]}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      enabled: true,
                      [ctrl.key]: Number(e.target.value),
                    }))
                  }
                  className="h-1 accent-[var(--signal)]"
                />
                <span className="tabular-nums text-right font-mono text-[10px] text-[var(--subtle)]">
                  {backdrop[ctrl.key]}{ctrl.unit}
                </span>
              </label>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-[11px] font-medium hover:border-[var(--signal)]"
            >
              <Upload className="h-3 w-3" />
              <span>Upload image</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(() => DEFAULT_APP_BACKDROP);
                onPresetSelected?.(DEFAULT_APP_BACKDROP.presetId);
              }}
              className="rounded-[7px] border border-[var(--line)] px-2.5 py-1.5 text-[11px] text-[var(--muted)] hover:text-[var(--text)]"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
