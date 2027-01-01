import { useEffect } from 'react';
import { buildRouteJsonLd, resolveRouteSeo } from '../lib/seo';
import type { DocCategory, DocPost, SiteConfig, ViewMode } from '../types/docs';

function upsertMeta(selector: string, attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function useDocumentSeo(params: {
  view: ViewMode;
  activePost: DocPost | null;
  categories: DocCategory[];
  config: SiteConfig;
}): void {
  const { view, activePost, categories, config } = params;

  useEffect(() => {
    const meta = resolveRouteSeo({ view, activePost, categories, config });
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${meta.canonicalPath}`;
    const absoluteOgImage = `${origin}/og-image.jpg`;

    document.title = meta.title;
    upsertCanonical(canonicalUrl);
    upsertMeta('meta[name="description"]', 'name', 'description', meta.description);
    upsertMeta('meta[name="robots"]', 'name', 'robots', meta.robots);
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', meta.ogType);
    const rawSiteName = config.siteName?.trim() || '';
    const safeSiteName = !rawSiteName || /^lumina/i.test(rawSiteName) ? 'Brinsharp' : rawSiteName;
    upsertMeta('meta[property="og:site_name"]', 'property', 'og:site_name', safeSiteName);
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
    upsertMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
    upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertMeta('meta[property="og:image"]', 'property', 'og:image', absoluteOgImage);
    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
    upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
    upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absoluteOgImage);

    const existingJsonLd = document.getElementById('brinsharp-route-jsonld');
    const jsonLd = buildRouteJsonLd(origin, meta);
    if (!jsonLd) {
      existingJsonLd?.remove();
      return;
    }

    const script =
      (existingJsonLd as HTMLScriptElement | null) ?? document.createElement('script');
    script.id = 'brinsharp-route-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(jsonLd);
    if (!existingJsonLd) {
      document.head.appendChild(script);
    }
  }, [view, activePost, categories, config]);
}
