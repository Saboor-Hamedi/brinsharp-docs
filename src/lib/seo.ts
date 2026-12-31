import type { DocCategory, DocPost, SiteConfig, ViewMode } from '../types/docs';

export const DEFAULT_SEO_TITLE = 'Brinsharp Documentation – Local-First Workspace Docs';
export const DEFAULT_SEO_DESCRIPTION =
  'Explore Brinsharp docs, keyboard shortcuts, and an interactive preview of the local-first Tauri 2.0 & Rust workspace with 28 languages and RTL.';
export const DEFAULT_SITE_URL = 'https://brinsharp.com';
export const OG_IMAGE_PATH = '/og-image.jpg';

export interface RouteSeoMeta {
  view: ViewMode;
  title: string;
  description: string;
  canonicalPath: string;
  ogType: 'website' | 'article';
  robots: string;
  article?: {
    headline: string;
    datePublished: string;
    dateModified: string;
    author: string;
    categoryName: string;
    keywords: string[];
  };
}

function clampText(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveRouteSeo(input: {
  view: ViewMode;
  activePost?: DocPost | null;
  categories?: DocCategory[];
  config?: SiteConfig;
}): RouteSeoMeta {
  const siteName = input.config?.siteName?.trim() || 'Brinsharp';
  const baseTitle = `${siteName} Documentation – Local-First Workspace Docs`;

  if (input.view === 'auth' || input.view === 'dashboard' || input.view === 'admin') {
    const label =
      input.view === 'admin'
        ? 'Admin Console'
        : input.view === 'dashboard'
        ? 'Dashboard'
        : 'Sign In';
    return {
      view: input.view,
      title: `${label} – ${siteName} Docs`,
      description: `Manage your ${siteName} documentation workspace, saved bookmarks, and settings.`,
      canonicalPath: `/${input.view}`,
      ogType: 'website',
      robots: 'noindex, nofollow',
    };
  }

  if (input.view === 'shortcuts') {
    return {
      view: 'shortcuts',
      title: `Keyboard Shortcuts – ${siteName} Docs`,
      description:
        'Complete reference of keyboard shortcuts for Brinsharp editor splits, command palette, integrated terminal, spatial canvas, and fast navigation.',
      canonicalPath: '/shortcuts',
      ogType: 'website',
      robots: 'index, follow',
    };
  }

  if (input.view === 'docs') {
    const post = input.activePost;
    if (post && post.status === 'published') {
      const catName =
        input.categories?.find((c) => c.id === post.categoryId)?.name ?? 'Documentation';
      const titleCandidate = `${post.title} – ${siteName} Docs`;
      return {
        view: 'docs',
        title: titleCandidate.length <= 68 ? titleCandidate : clampText(titleCandidate, 68),
        description: clampText(
          post.excerpt || `Read the ${post.title} guide in ${siteName} documentation.`,
          160
        ),
        canonicalPath: `/docs/${encodeURIComponent(post.slug)}`,
        ogType: 'article',
        robots: 'index, follow',
        article: {
          headline: post.title,
          datePublished: post.createdAt,
          dateModified: post.updatedAt,
          author: post.author || 'Saboor Hamedi',
          categoryName: catName,
          keywords: post.tags,
        },
      };
    }

    return {
      view: 'docs',
      title: `Documentation Guides – ${siteName} Docs`,
      description:
        'Browse step-by-step Brinsharp guides covering installation, Tauri 2.0 architecture, Markdown splits, spatial canvas, terminal, AI diffs, and RTL.',
      canonicalPath: '/docs',
      ogType: 'website',
      robots: 'index, follow',
    };
  }

  return {
    view: 'home',
    title: baseTitle,
    description: clampText(input.config?.tagline
      ? `${DEFAULT_SEO_DESCRIPTION}`
      : DEFAULT_SEO_DESCRIPTION, 160),
    canonicalPath: '/',
    ogType: 'website',
    robots: 'index, follow',
  };
}

export function buildRouteJsonLd(
  origin: string,
  meta: RouteSeoMeta
): Record<string, unknown> | null {
  if (meta.robots.startsWith('noindex') || meta.view === 'home') return null;

  const pageUrl = `${origin}${meta.canonicalPath}`;
  const breadcrumbItems: Array<Record<string, unknown>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: `${origin}/`,
    },
  ];

  if (meta.view === 'shortcuts') {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 2,
      name: 'Keyboard Shortcuts',
      item: pageUrl,
    });
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: meta.title,
          description: meta.description,
          url: pageUrl,
          inLanguage: 'en',
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
      ],
    };
  }

  breadcrumbItems.push({
    '@type': 'ListItem',
    position: 2,
    name: 'Documentation',
    item: `${origin}/docs`,
  });

  if (meta.article) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: meta.article.headline,
      item: pageUrl,
    });
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TechArticle',
          headline: meta.article.headline,
          description: meta.description,
          url: pageUrl,
          mainEntityOfPage: pageUrl,
          articleSection: meta.article.categoryName,
          keywords: meta.article.keywords.join(', '),
          datePublished: meta.article.datePublished,
          dateModified: meta.article.dateModified,
          inLanguage: 'en',
          image: `${origin}${OG_IMAGE_PATH}`,
          author: {
            '@type': 'Person',
            name: meta.article.author,
            url: DEFAULT_SITE_URL,
          },
          publisher: {
            '@type': 'Person',
            name: 'Saboor Hamedi',
            url: DEFAULT_SITE_URL,
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
      ],
    };
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: meta.title,
        description: meta.description,
        url: pageUrl,
        inLanguage: 'en',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems,
      },
    ],
  };
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /docs',
    'Allow: /docs/',
    'Allow: /shortcuts',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /auth',
    'Disallow: /login',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin: string, posts: DocPost[]): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const published = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => a.order - b.order);

  const latestMod =
    published.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), '') ||
    new Date().toISOString();
  const latestDate = latestMod.slice(0, 10);

  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${cleanOrigin}/`, lastmod: latestDate, changefreq: 'weekly', priority: '1.0' },
    { loc: `${cleanOrigin}/docs`, lastmod: latestDate, changefreq: 'weekly', priority: '0.9' },
    { loc: `${cleanOrigin}/shortcuts`, lastmod: latestDate, changefreq: 'monthly', priority: '0.8' },
    ...published.map((post) => ({
      loc: `${cleanOrigin}/docs/${encodeURIComponent(post.slug)}`,
      lastmod: (post.updatedAt || latestMod).slice(0, 10),
      changefreq: 'monthly',
      priority: post.featured ? '0.85' : '0.75',
    })),
  ];

  const entries = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function injectHtmlSeo(
  html: string,
  origin: string,
  meta: RouteSeoMeta
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const canonicalUrl = `${cleanOrigin}${meta.canonicalPath}`;
  const ogImageUrl = `${cleanOrigin}${OG_IMAGE_PATH}`;
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeRobots = escapeHtmlAttr(meta.robots);
  const safeUrl = escapeHtmlAttr(canonicalUrl);
  const safeImg = escapeHtmlAttr(ogImageUrl);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${safeRobots}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${meta.ogType}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${safeImg}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImg}" />`
    );

  const serverHeadTags: string[] = [
    `    <link rel="canonical" href="${safeUrl}" />`,
    `    <meta property="og:url" content="${safeUrl}" />`,
  ];

  const routeJsonLd = buildRouteJsonLd(cleanOrigin, meta);
  if (routeJsonLd) {
    const safeJson = JSON.stringify(routeJsonLd).replace(/</g, '\\u003c');
    serverHeadTags.push(
      `    <script id="brinsharp-route-jsonld" type="application/ld+json">${safeJson}</script>`
    );
  }

  out = out.replace('</head>', `${serverHeadTags.join('\n')}\n  </head>`);
  return out;
}
