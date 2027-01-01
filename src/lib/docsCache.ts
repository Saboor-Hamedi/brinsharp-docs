import type { DocsPayload } from '../types/docs';

const CACHE_KEY_PREFIX = 'brinsharp-docs-cache-v3';
const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedDocsEnvelope {
  savedAt: number;
  scope: 'admin' | 'public';
  payload: DocsPayload;
}

function getCacheKey(isAdmin: boolean): string {
  return `${CACHE_KEY_PREFIX}:${isAdmin ? 'admin' : 'public'}`;
}

export function readDocsCache(isAdmin: boolean, allowStale = false): DocsPayload | null {
  try {
    const raw = localStorage.getItem(getCacheKey(isAdmin));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedDocsEnvelope>;
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      !parsed.payload ||
      !Array.isArray(parsed.payload.posts) ||
      !Array.isArray(parsed.payload.categories)
    ) {
      return null;
    }
    const age = Date.now() - parsed.savedAt;
    if (!allowStale && (age < 0 || age > DEFAULT_TTL_MS)) {
      return null;
    }
    return parsed.payload;
  } catch {
    return null;
  }
}

export function writeDocsCache(isAdmin: boolean, payload: DocsPayload): void {
  try {
    const envelope: CachedDocsEnvelope = {
      savedAt: Date.now(),
      scope: isAdmin ? 'admin' : 'public',
      payload,
    };
    localStorage.setItem(getCacheKey(isAdmin), JSON.stringify(envelope));
  } catch {
    // ignore storage quota errors
  }
}

export function invalidateDocsCache(): void {
  try {
    localStorage.removeItem(getCacheKey(true));
    localStorage.removeItem(getCacheKey(false));
  } catch {
    // ignore
  }
}
