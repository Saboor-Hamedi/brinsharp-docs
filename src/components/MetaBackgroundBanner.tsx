import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Link2,
  MoveVertical,
  Shuffle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  COVER_WALLPAPERS,
  NoteCoverConfig,
  resolveWallpaperSrc,
} from '../data/luminaWallpapers';
import { DropdownPalette } from './LuminaDropdown';

interface MetaBackgroundBannerProps {
  cover: NoteCoverConfig | null;
  timestamp: string;
  palette: DropdownPalette;
  onChange: (next: NoteCoverConfig | null) => void;
}

type PickerTab = 'gallery' | 'link' | 'upload';

export function MetaBackgroundBanner({
  cover,
  timestamp,
  palette,
  onChange,
}: MetaBackgroundBannerProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PickerTab>('gallery');
  const [urlInput, setUrlInput] = useState('');
  const [repositioning, setRepositioning] = useState(false);
  const [dragPosY, setDragPosY] = useState(cover?.positionY ?? 50);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ startY: number; startPos: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDragPosY(cover?.positionY ?? 50);
  }, [cover?.positionY]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const coverSrc = cover ? resolveWallpaperSrc(cover.presetId, cover.customUrl) : '';

  const handleShuffle = () => {
    const others = COVER_WALLPAPERS.filter((w) => w.id !== cover?.presetId);
    const pick = others[Math.floor(Math.random() * others.length)] ?? COVER_WALLPAPERS[0];
    onChange({ presetId: pick.id, positionY: 50 });
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
      onChange({ customUrl: parsed.toString(), positionY: 50 });
      setUrlInput('');
      setPickerOpen(false);
    } catch {
      // Ignore invalid URL
    }
  };

  const handleFileUpload = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        try {
          const maxW = 1200;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            onChange({ customUrl: dataUrl, positionY: 50 });
          } else {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            onChange({ customUrl: canvas.toDataURL('image/jpeg', 0.86), positionY: 50 });
          }
        } catch {
          onChange({ customUrl: dataUrl, positionY: 50 });
        }
        setPickerOpen(false);
      };
      img.onerror = () => {
        onChange({ customUrl: dataUrl, positionY: 50 });
        setPickerOpen(false);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleRepoDown = (e: React.PointerEvent) => {
    if (!repositioning || !cover) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { startY: e.clientY, startPos: dragPosY };
  };

  const handleRepoMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const delta = e.clientY - dragStartRef.current.startY;
    const next = Math.max(0, Math.min(100, dragStartRef.current.startPos - delta * 0.45));
    setDragPosY(Math.round(next));
  };

  const handleRepoUp = () => {
    if (!dragStartRef.current || !cover) return;
    dragStartRef.current = null;
    onChange({ ...cover, positionY: dragPosY });
  };

  return (
    <div ref={rootRef} className="relative mb-4 w-full select-none">
      {!cover ? (
        /* Empty dotted canvas slot matching Lumina's note-cover-empty-canvas */
        <div
          className="group relative flex h-[112px] w-full items-center justify-center rounded-[10px] border border-dashed transition-colors"
          style={{
            borderColor: palette.borderStrong,
            backgroundColor: 'rgba(128,128,128,0.03)',
            backgroundImage: `radial-gradient(${palette.faint}44 1px, transparent 1px)`,
            backgroundSize: '16px 16px',
          }}
        >
          <span
            className="absolute top-2.5 left-2.5 rounded-[5px] border px-2 py-0.5 font-mono text-[9.5px]"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.muted,
            }}
          >
            {timestamp}
          </span>

          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-[7px] border px-3 py-1.5 text-[11px] font-medium transition-colors hover:opacity-100"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
              color: palette.text,
            }}
          >
            <ImagePlus className="h-3.5 w-3.5" style={{ color: palette.accent }} />
            <span>Add cover</span>
          </button>

          <button
            type="button"
            onClick={handleShuffle}
            title="Random studio cover"
            aria-label="Random studio cover"
            className="absolute top-2.5 right-2.5 grid h-6 w-6 place-items-center rounded-[5px] border transition-opacity hover:opacity-100"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.muted,
            }}
          >
            <Shuffle className="h-3 w-3" />
          </button>
        </div>
      ) : (
        /* Active MetaBackground Cover Banner */
        <div
          onPointerDown={handleRepoDown}
          onPointerMove={handleRepoMove}
          onPointerUp={handleRepoUp}
          onPointerCancel={handleRepoUp}
          className={`group relative h-[126px] w-full overflow-hidden rounded-[10px] border ${
            repositioning ? 'cursor-ns-resize' : ''
          }`}
          style={{ borderColor: palette.border }}
        >
          <img
            src={coverSrc}
            alt="Note meta cover background"
            draggable={false}
            className="h-full w-full object-cover transition-[object-position] duration-75"
            style={{ objectPosition: `center ${dragPosY}%` }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.22) 0%, transparent 42%, rgba(0,0,0,0.38) 100%)',
            }}
          />

          {/* Top-left Timestamp Badge */}
          <span className="absolute top-2.5 left-2.5 rounded-[5px] border border-white/15 bg-black/45 px-2 py-0.5 font-mono text-[9.5px] text-white/90 backdrop-blur-sm">
            {timestamp}
          </span>

          {/* Top-right Quick Shuffle */}
          <button
            type="button"
            onClick={handleShuffle}
            title="Randomize cover wallpaper"
            aria-label="Randomize cover wallpaper"
            className="absolute top-2.5 right-2.5 grid h-6 w-6 place-items-center rounded-[5px] border border-white/15 bg-black/45 text-white/85 backdrop-blur-sm transition-opacity hover:bg-black/65"
          >
            <Shuffle className="h-3 w-3" />
          </button>

          {/* Reposition Helper Chip */}
          {repositioning && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="rounded-full border border-white/25 bg-black/60 px-3 py-1 font-mono text-[10.5px] text-white backdrop-blur-sm">
                Drag image vertically · {dragPosY}%
              </span>
            </div>
          )}

          {/* Bottom-right MetaBackground Controls */}
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-[7px] border border-white/15 bg-black/50 p-0.5 text-[10.5px] text-white/90 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                setRepositioning(false);
                setPickerOpen((o) => !o);
              }}
              className="rounded-[5px] px-2 py-1 font-medium transition-colors hover:bg-white/15"
            >
              Change cover
            </button>
            <button
              type="button"
              onClick={() => {
                setPickerOpen(false);
                setRepositioning((r) => !r);
              }}
              className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 font-medium transition-colors ${
                repositioning ? 'bg-white/25 text-white' : 'hover:bg-white/15'
              }`}
            >
              <MoveVertical className="h-2.5 w-2.5" />
              <span>{repositioning ? 'Done' : 'Reposition'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRepositioning(false);
                setPickerOpen(false);
                onChange(null);
              }}
              title="Remove cover"
              aria-label="Remove cover"
              className="grid h-6 w-6 place-items-center rounded-[5px] transition-colors hover:bg-red-500/40"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Islands Cover Picker Popover (Gallery · Link · Upload) */}
      {pickerOpen && (
        <div
          className="lumina-popover-enter absolute right-0 bottom-auto left-auto top-[calc(100%+6px)] z-40 w-[320px] max-w-[92vw] overflow-hidden rounded-[12px] border p-3"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.borderStrong,
            color: palette.text,
            boxShadow: '0 20px 50px rgba(0,0,0,0.38)',
          }}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1 text-[11px] font-medium">
              {([
                { id: 'gallery', label: 'Gallery' },
                { id: 'link', label: 'Link' },
                { id: 'upload', label: 'Upload' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="rounded-[6px] px-2.5 py-1 transition-colors"
                  style={{
                    backgroundColor: activeTab === tab.id ? palette.accentSoft : 'transparent',
                    color: activeTab === tab.id ? palette.accent : palette.muted,
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close cover picker"
              onClick={() => setPickerOpen(false)}
              className="rounded p-0.5 opacity-65 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeTab === 'gallery' && (
            <div className="grid max-h-[210px] grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
              {COVER_WALLPAPERS.map((wp) => {
                const selected = !cover?.customUrl && cover?.presetId === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      onChange({ presetId: wp.id, positionY: 50 });
                      setPickerOpen(false);
                    }}
                    title={wp.label}
                    className="group relative h-[48px] overflow-hidden rounded-[7px] border-2 transition-transform hover:scale-[1.03]"
                    style={{
                      borderColor: selected ? palette.accent : 'transparent',
                    }}
                  >
                    <img
                      src={wp.value}
                      alt={wp.label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {selected && (
                      <span
                        className="absolute top-1 right-1 grid h-4 w-4 place-items-center rounded-full text-black"
                        style={{ backgroundColor: palette.accent }}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-black/55 px-1 py-0.5 text-[8.5px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                      {wp.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'link' && (
            <form onSubmit={handleApplyUrl} className="space-y-2 py-1">
              <div
                className="flex h-[32px] items-center gap-2 rounded-[7px] border px-2.5"
                style={{ backgroundColor: palette.inputBg, borderColor: palette.border }}
              >
                <Link2 className="h-3.5 w-3.5 shrink-0" style={{ color: palette.faint }} />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/cover.jpg"
                  className="min-w-0 flex-1 bg-transparent text-[11.5px] focus:outline-none"
                  style={{ color: palette.text }}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-[7px] py-1.5 text-[11.5px] font-semibold text-black"
                style={{ backgroundColor: palette.accent }}
              >
                Apply Image URL
              </button>
            </form>
          )}

          {activeTab === 'upload' && (
            <div className="py-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed py-6 text-center transition-colors hover:opacity-90"
                style={{ borderColor: palette.borderStrong, backgroundColor: palette.inputBg }}
              >
                <Upload className="h-4 w-4" style={{ color: palette.accent }} />
                <span className="text-[11.5px] font-medium">Choose local image</span>
                <span className="text-[10px]" style={{ color: palette.faint }}>
                  Auto-compressed in browser (saved locally)
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
