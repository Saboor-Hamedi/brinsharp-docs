/**
 * Bundled Studio Wallpapers (`luminaWallpapers.ts`)
 * Mirror of `src/renderer/src/features/Editor/meta/coverWallpapers.ts` on `lumina-language`.
 * Shared single source of truth for Note Cover Backgrounds (`MetaBackgroundBanner`)
 * and Studio App Backdrops (`AppBackdrop` stage in `LuminaWorkspacePreview`).
 */
import alpineNightImg from '../assets/wallpapers/alpine-night.jpg';
import amberGlassImg from '../assets/wallpapers/amber-glass.jpg';
import coastalDawnImg from '../assets/wallpapers/coastal-dawn.jpg';
import deepSeaWhaleImg from '../assets/wallpapers/deep-sea-whale.jpg';
import duskDunesImg from '../assets/wallpapers/dusk-dunes.jpg';
import emeraldMistImg from '../assets/wallpapers/emerald-mist.jpg';
import glacierGlassImg from '../assets/wallpapers/glacier-glass.jpg';
import midnightRainImg from '../assets/wallpapers/midnight-rain.jpg';
import monochromeWaveImg from '../assets/wallpapers/monochrome-wave.jpg';
import oceanWavesImg from '../assets/wallpapers/ocean-waves.jpg';
import roseQuartzImg from '../assets/wallpapers/rose-quartz.jpg';
import silkRibbonImg from '../assets/wallpapers/silk-ribbon.jpg';
import sonomaHorizonImg from '../assets/wallpapers/sonoma-horizon.jpg';
import violetSilkImg from '../assets/wallpapers/violet-silk.jpg';

export interface CoverWallpaperPreset {
  id: string;
  label: string;
  value: string;
  tone: 'dark' | 'light';
}

export const COVER_WALLPAPERS: CoverWallpaperPreset[] = [
  { id: 'emerald-mist', label: 'Emerald Mist', value: emeraldMistImg, tone: 'dark' },
  { id: 'midnight-rain', label: 'Midnight Rain', value: midnightRainImg, tone: 'dark' },
  { id: 'alpine-night', label: 'Alpine Night', value: alpineNightImg, tone: 'dark' },
  { id: 'deep-sea-whale', label: 'Deep Sea Whale', value: deepSeaWhaleImg, tone: 'dark' },
  { id: 'ocean-waves', label: 'Ocean Waves', value: oceanWavesImg, tone: 'dark' },
  { id: 'glacier-glass', label: 'Glacier Glass', value: glacierGlassImg, tone: 'dark' },
  { id: 'violet-silk', label: 'Violet Silk', value: violetSilkImg, tone: 'dark' },
  { id: 'amber-glass', label: 'Amber Glass', value: amberGlassImg, tone: 'dark' },
  { id: 'dusk-dunes', label: 'Dusk Dunes', value: duskDunesImg, tone: 'dark' },
  { id: 'sonoma-horizon', label: 'Sonoma Horizon', value: sonomaHorizonImg, tone: 'light' },
  { id: 'coastal-dawn', label: 'Coastal Dawn', value: coastalDawnImg, tone: 'light' },
  { id: 'silk-ribbon', label: 'Silk Ribbon', value: silkRibbonImg, tone: 'light' },
  { id: 'rose-quartz', label: 'Rose Quartz', value: roseQuartzImg, tone: 'light' },
  { id: 'monochrome-wave', label: 'Monochrome Wave', value: monochromeWaveImg, tone: 'light' },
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
  if (custom) return custom;
  const match = COVER_WALLPAPERS.find((w) => w.id === presetId);
  return match?.value ?? COVER_WALLPAPERS[0].value;
}
