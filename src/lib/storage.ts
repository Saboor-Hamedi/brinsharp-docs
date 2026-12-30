import {
  DEFAULT_CATEGORIES,
  DEFAULT_POSTS,
  DEFAULT_SITE_CONFIG,
} from '../data/seedDocs';
import { DocCategory, DocPost, SiteConfig, ThemeMode } from '../types/docs';

const STORAGE_KEYS = {
  posts: 'lumina-docs-posts-v1',
  categories: 'lumina-docs-categories-v1',
  config: 'lumina-docs-config-v1',
  theme: 'lumina-docs-theme',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadPosts(): DocPost[] {
  const stored = safeReadJson<DocPost[] | null>(STORAGE_KEYS.posts, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    return DEFAULT_POSTS;
  }
  return stored;
}

export function savePosts(posts: DocPost[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.posts, JSON.stringify(posts));
  } catch {
    // Storage quota full or disabled
  }
}

export function loadCategories(): DocCategory[] {
  const stored = safeReadJson<DocCategory[] | null>(STORAGE_KEYS.categories, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    return DEFAULT_CATEGORIES;
  }
  return stored;
}

export function saveCategories(categories: DocCategory[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  } catch {
    // Storage quota full or disabled
  }
}

export function loadSiteConfig(): SiteConfig {
  const stored = safeReadJson<Partial<SiteConfig> | null>(STORAGE_KEYS.config, null);
  if (!stored || typeof stored !== 'object') {
    return DEFAULT_SITE_CONFIG;
  }
  return {
    ...DEFAULT_SITE_CONFIG,
    ...stored,
  };
}

export function saveSiteConfig(config: SiteConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config));
  } catch {
    // Storage quota full or disabled
  }
}

export function loadThemePreference(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.theme);
    if (stored === 'dark' || stored === 'light') return stored;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // ignore
  }
}

let themeTransitionTimer: number | null = null;

export function applyThemeToDom(theme: ThemeMode, animate = false): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const toggleClass = () => {
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  };

  if (!animate) {
    toggleClass();
    return;
  }

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    toggleClass();
    return;
  }

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  const applyWithCssTransition = () => {
    root.classList.add('theme-transitioning');
    if (themeTransitionTimer !== null) {
      window.clearTimeout(themeTransitionTimer);
    }
    toggleClass();
    themeTransitionTimer = window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
      themeTransitionTimer = null;
    }, 420);
  };

  if (typeof docWithVT.startViewTransition === 'function') {
    try {
      docWithVT.startViewTransition(() => {
        toggleClass();
      });
      return;
    } catch {
      // Fallback smoothly to CSS class transition
    }
  }

  applyWithCssTransition();
}

export function resetAllStorage(): {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
} {
  savePosts(DEFAULT_POSTS);
  saveCategories(DEFAULT_CATEGORIES);
  saveSiteConfig(DEFAULT_SITE_CONFIG);
  return {
    posts: DEFAULT_POSTS,
    categories: DEFAULT_CATEGORIES,
    config: DEFAULT_SITE_CONFIG,
  };
}

/**
 * SHA-256 hashing via Web Crypto API for optional local admin passcode lock.
 * Avoids storing plaintext passcodes in localStorage.
 */
export async function hashPasscode(passcode: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`lumina-docs-local:${passcode}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
