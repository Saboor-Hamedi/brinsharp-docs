import { sanitizeImageSrc } from '../lib/urlSafety';

/**
 * Bundled Studio Wallpapers (`luminaWallpapers.ts`)
 * Mirror of `src/renderer/src/features/Editor/meta/coverWallpapers.ts` on `lumina-language`.
 * Shared single source of truth for Note Cover Backgrounds (`MetaBackgroundBanner`)
 * and Studio App Backdrops (`AppBackdrop` stage in `LuminaWorkspacePreview`).
 */
export interface CoverWallpaperPreset {
  id: string;
  label: string;
  value: string;
  tone: 'dark' | 'light';
}

export const COVER_WALLPAPERS: CoverWallpaperPreset[] = [
  { id: 'emerald-mist', label: 'Emerald Mist', value: '/src/assets/wallpapers/emerald-mist.webp', tone: 'dark' },
  { id: 'midnight-rain', label: 'Midnight Rain', value: '/src/assets/wallpapers/midnight-rain.webp', tone: 'dark' },
  { id: 'alpine-night', label: 'Alpine Night', value: '/src/assets/wallpapers/alpine-night.webp', tone: 'dark' },
  { id: 'deep-sea-whale', label: 'Deep Sea Whale', value: '/src/assets/wallpapers/deep-sea-whale.webp', tone: 'dark' },
  { id: 'ocean-waves', label: 'Ocean Waves', value: '/src/assets/wallpapers/ocean-waves.webp', tone: 'dark' },
  { id: 'glacier-glass', label: 'Glacier Glass', value: '/src/assets/wallpapers/glacier-glass.webp', tone: 'dark' },
  { id: 'violet-silk', label: 'Violet Silk', value: '/src/assets/wallpapers/violet-silk.webp', tone: 'dark' },
  { id: 'amber-glass', label: 'Amber Glass', value: '/src/assets/wallpapers/amber-glass.webp', tone: 'dark' },
  { id: 'dusk-dunes', label: 'Dusk Dunes', value: '/src/assets/wallpapers/dusk-dunes.webp', tone: 'dark' },
  { id: 'sonoma-horizon', label: 'Sonoma Horizon', value: '/src/assets/wallpapers/sonoma-horizon.webp', tone: 'light' },
  { id: 'coastal-dawn', label: 'Coastal Dawn', value: '/src/assets/wallpapers/coastal-dawn.webp', tone: 'light' },
  { id: 'silk-ribbon', label: 'Silk Ribbon', value: '/src/assets/wallpapers/silk-ribbon.webp', tone: 'light' },
  { id: 'rose-quartz', label: 'Rose Quartz', value: '/src/assets/wallpapers/rose-quartz.webp', tone: 'light' },
  { id: 'monochrome-wave', label: 'Monochrome Wave', value: '/src/assets/wallpapers/monochrome-wave.webp', tone: 'light' },
];

export interface NoteCoverConfig {
  presetId?: string;
  customUrl?: string;
  positionY: number;
}

export interface AppBackdropConfig {
  enabled: boolean;
  presetId: string;
  customImage: string | null;
  padding: number;
  borderRadius: number;
  blur: number;
  dim: number;
}

export const DEFAULT_APP_BACKDROP: AppBackdropConfig = {
  enabled: true,
  presetId: 'emerald-mist',
  customImage: null,
  padding: 16,
  borderRadius: 14,
  blur: 0,
  dim: 12,
};

export const BACKDROP_LIMITS = {
  padding: { min: 0, max: 36, step: 1 },
  borderRadius: { min: 0, max: 24, step: 1 },
  blur: { min: 0, max: 24, step: 1 },
  dim: { min: 0, max: 65, step: 1 },
} as const;

export function resolveWallpaperSrc(presetId?: string, custom?: string | null): string {
  if (custom) {
    const safe = sanitizeImageSrc(custom);
    if (safe) return safe;
  }
  const match = COVER_WALLPAPERS.find((w) => w.id === presetId);
  return match?.value ?? COVER_WALLPAPERS[0].value;
}
