export type DetectedOs = 'mac' | 'win' | 'linux';

export interface ReleaseAssetMap {
  macDmg: string;
  winExe: string;
  winMsi: string | null;
  linuxAppImage: string;
  linuxDeb: string;
  checksums: string;
}

export interface LatestReleaseInfo {
  tagName: string;
  publishedAt: string | null;
  releaseUrl: string;
  assets: ReleaseAssetMap;
  sizes: Partial<Record<keyof ReleaseAssetMap, number>>;
  source: 'live' | 'cached' | 'default';
}

const REPO_BASE = 'https://github.com/Saboor-Hamedi/lumina';
const CACHE_KEY = 'lumina-latest-release-cache-v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

/**
 * Always-latest canonical GitHub download endpoints.
 * Even before the API responds (or if rate-limited), these URLs always
 * redirect straight to the newest published release binary.
 */
export const DEFAULT_LATEST_RELEASE: LatestReleaseInfo = {
  tagName: 'v4.1.2',
  publishedAt: null,
  releaseUrl: `${REPO_BASE}/releases/latest`,
  assets: {
    macDmg: `${REPO_BASE}/releases/latest/download/Lumina-macos-universal.dmg`,
    winExe: `${REPO_BASE}/releases/latest/download/Lumina-windows-x64-setup.exe`,
    winMsi: null,
    linuxAppImage: `${REPO_BASE}/releases/latest/download/Lumina-linux-amd64.AppImage`,
    linuxDeb: `${REPO_BASE}/releases/latest/download/Lumina-linux-amd64.deb`,
    checksums: `${REPO_BASE}/releases/latest/download/SHA256SUMS.txt`,
  },
  sizes: {},
  source: 'default',
};

export function formatBytes(bytes?: number): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function getPrimaryAssetUrl(release: LatestReleaseInfo, os: DetectedOs): string {
  if (os === 'win') return release.assets.winExe;
  if (os === 'linux') return release.assets.linuxAppImage;
  return release.assets.macDmg;
}

interface GitHubAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  published_at?: string;
  html_url?: string;
  assets?: GitHubAsset[];
}

export async function fetchLatestLuminaRelease(repoUrl: string): Promise<LatestReleaseInfo> {
  // Check repo match so custom repoUrl still constructs correct fallback links
  const match = repoUrl.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git|\/)?$/i);
  const slug = match?.[1] ?? 'Saboor-Hamedi/lumina';
  const baseUrl = `https://github.com/${slug}`;

  const fallback: LatestReleaseInfo = {
    ...DEFAULT_LATEST_RELEASE,
    releaseUrl: `${baseUrl}/releases/latest`,
    assets: {
      macDmg: `${baseUrl}/releases/latest/download/Lumina-macos-universal.dmg`,
      winExe: `${baseUrl}/releases/latest/download/Lumina-windows-x64-setup.exe`,
      winMsi: null,
      linuxAppImage: `${baseUrl}/releases/latest/download/Lumina-linux-amd64.AppImage`,
      linuxDeb: `${baseUrl}/releases/latest/download/Lumina-linux-amd64.deb`,
      checksums: `${baseUrl}/releases/latest/download/SHA256SUMS.txt`,
    },
  };

  try {
    const cachedRaw = localStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as { timestamp: number; slug: string; data: LatestReleaseInfo };
      if (parsed.slug === slug && Date.now() - parsed.timestamp < CACHE_TTL_MS && parsed.data?.tagName) {
        return { ...parsed.data, source: 'cached' };
      }
    }
  } catch {
    // ignore cache read failures
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${slug}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return fallback;

    const json = (await res.json()) as GitHubReleaseResponse;
    if (!json.tag_name) return fallback;

    const assetsList = Array.isArray(json.assets) ? json.assets : [];
    const findAsset = (predicate: (name: string) => boolean) =>
      assetsList.find((a) => typeof a.name === 'string' && predicate(a.name));

    const macAsset =
      findAsset((n) => n === 'Lumina-macos-universal.dmg') ??
      findAsset((n) => n.toLowerCase().endsWith('.dmg'));
    const winExeAsset =
      findAsset((n) => n === 'Lumina-windows-x64-setup.exe') ??
      findAsset((n) => n.toLowerCase().endsWith('.exe'));
    const winMsiAsset = findAsset((n) => n.toLowerCase().endsWith('.msi'));
    const appImageAsset =
      findAsset((n) => n === 'Lumina-linux-amd64.AppImage') ??
      findAsset((n) => n.toLowerCase().endsWith('.appimage'));
    const debAsset =
      findAsset((n) => n === 'Lumina-linux-amd64.deb') ??
      findAsset((n) => n.toLowerCase().endsWith('.deb'));
    const sumAsset = findAsset((n) => n.toUpperCase().includes('SHA256SUMS'));

    const info: LatestReleaseInfo = {
      tagName: json.tag_name,
      publishedAt: json.published_at ?? null,
      releaseUrl: json.html_url ?? fallback.releaseUrl,
      assets: {
        macDmg: macAsset?.browser_download_url ?? fallback.assets.macDmg,
        winExe: winExeAsset?.browser_download_url ?? fallback.assets.winExe,
        winMsi: winMsiAsset?.browser_download_url ?? null,
        linuxAppImage: appImageAsset?.browser_download_url ?? fallback.assets.linuxAppImage,
        linuxDeb: debAsset?.browser_download_url ?? fallback.assets.linuxDeb,
        checksums: sumAsset?.browser_download_url ?? fallback.assets.checksums,
      },
      sizes: {
        macDmg: macAsset?.size,
        winExe: winExeAsset?.size,
        winMsi: winMsiAsset?.size,
        linuxAppImage: appImageAsset?.size,
        linuxDeb: debAsset?.size,
      },
      source: 'live',
    };

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), slug, data: info }));
    } catch {
      // ignore storage errors
    }

    return info;
  } catch {
    return fallback;
  }
}
