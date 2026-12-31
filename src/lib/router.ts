import type { ViewMode } from '../types/docs';

export interface ParsedRoute {
  view: ViewMode;
  docSlug: string | null;
  hash: string;
}

const VALID_STATIC_ROUTES: Record<string, ViewMode> = {
  '/': 'home',
  '/docs': 'docs',
  '/shortcuts': 'shortcuts',
  '/auth': 'auth',
  '/login': 'auth',
  '/dashboard': 'dashboard',
  '/admin': 'admin',
};

export function parseRoute(
  pathname: string = window.location.pathname,
  search: string = window.location.search,
  hash: string = window.location.hash
): ParsedRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const queryDoc = params.get('doc');

  if (cleanPath.startsWith('/docs/')) {
    const rawSlug = cleanPath.slice('/docs/'.length).split('/')[0];
    const docSlug = rawSlug ? decodeURIComponent(rawSlug) : queryDoc;
    return { view: 'docs', docSlug: docSlug || null, hash };
  }

  if (queryDoc && cleanPath === '/') {
    return { view: 'docs', docSlug: queryDoc, hash };
  }

  const matched = VALID_STATIC_ROUTES[cleanPath];
  return {
    view: matched ?? 'home',
    docSlug: matched === 'docs' ? queryDoc : null,
    hash,
  };
}

export function formatRoutePath(view: ViewMode, docSlug?: string | null, hash = ''): string {
  const cleanHash = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  if (view === 'home') return `/${cleanHash}`;
  if (view === 'docs') {
    return docSlug ? `/docs/${encodeURIComponent(docSlug)}${cleanHash}` : `/docs${cleanHash}`;
  }
  return `/${view}${cleanHash}`;
}

export function pushRoute(
  view: ViewMode,
  options?: { docSlug?: string | null; hash?: string; replace?: boolean }
): void {
  const nextUrl = formatRoutePath(view, options?.docSlug, options?.hash ?? '');
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;
  if (options?.replace) {
    window.history.replaceState({ view, docSlug: options?.docSlug ?? null }, '', nextUrl);
  } else {
    window.history.pushState({ view, docSlug: options?.docSlug ?? null }, '', nextUrl);
  }
}
