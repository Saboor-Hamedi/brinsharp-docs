import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SITE_CONFIG } from '../data/seedMeta';
import type { DocCategory, DocPost, DocStatus, SiteConfig } from '../types/docs';

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
}

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

interface PublicSeoSnapshot {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  fetchedAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let cachedSnapshot: PublicSeoSnapshot | null = null;

function readFirebaseTarget(): { projectId: string; databaseId: string } | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!raw.projectId) return null;
    return {
      projectId: raw.projectId,
      databaseId: raw.firestoreDatabaseId || '(default)',
    };
  } catch {
    return null;
  }
}

function strVal(v?: FirestoreValue): string {
  return typeof v?.stringValue === 'string' ? v.stringValue : '';
}

function numVal(v?: FirestoreValue, fallback = 1): number {
  if (typeof v?.doubleValue === 'number' && Number.isFinite(v.doubleValue)) return v.doubleValue;
  if (typeof v?.integerValue === 'string') {
    const parsed = Number(v.integerValue);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function tsVal(v?: FirestoreValue): string {
  return typeof v?.timestampValue === 'string' && v.timestampValue
    ? v.timestampValue
    : new Date().toISOString();
}

function docIdFromName(name?: string): string {
  if (!name) return '';
  const parts = name.split('/');
  return parts[parts.length - 1] ?? '';
}

/**
 * Fetches live published docs, categories, and siteConfig from the public
 * Firestore REST API for dynamic /sitemap.xml and SSR SEO tags (zero hardcoded docs).
 */
export async function fetchPublicDocsForSeo(): Promise<{
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
}> {
  if (cachedSnapshot && Date.now() - cachedSnapshot.fetchedAt < CACHE_TTL_MS) {
    return {
      posts: cachedSnapshot.posts,
      categories: cachedSnapshot.categories,
      config: cachedSnapshot.config,
    };
  }

  const target = readFirebaseTarget();
  if (!target) {
    return { posts: [], categories: [], config: { ...DEFAULT_SITE_CONFIG } };
  }

  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId
  )}/databases/${encodeURIComponent(target.databaseId)}/documents`;

  try {
    const [postsRes, catsRes, cfgRes] = await Promise.all([
      fetch(`${base}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'docPosts' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 200,
          },
        }),
      }),
      fetch(`${base}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'docCategories' }],
            limit: 50,
          },
        }),
      }),
      fetch(`${base}/siteConfig/main`),
    ]);

    const posts: DocPost[] = [];
    if (postsRes.ok) {
      const rows = (await postsRes.json()) as Array<{ document?: FirestoreDocument }>;
      for (const row of rows) {
        const d = row.document;
        if (!d?.fields) continue;
        const id = strVal(d.fields.id) || docIdFromName(d.name);
        if (!id) continue;
        const statusRaw = strVal(d.fields.status);
        const status: DocStatus =
          statusRaw === 'published' || statusRaw === 'draft' || statusRaw === 'archived'
            ? statusRaw
            : 'published';
        const tags = (d.fields.tags?.arrayValue?.values ?? [])
          .map((t) => strVal(t))
          .filter(Boolean);
        posts.push({
          id,
          slug: strVal(d.fields.slug) || id,
          title: strVal(d.fields.title) || 'Untitled',
          excerpt: strVal(d.fields.excerpt),
          categoryId: strVal(d.fields.categoryId) || 'getting-started',
          status,
          order: numVal(d.fields.order, 1),
          featured: Boolean(d.fields.featured?.booleanValue),
          tags,
          content: '',
          author: strVal(d.fields.author) || DEFAULT_SITE_CONFIG.adminName,
          createdAt: tsVal(d.fields.createdAt),
          updatedAt: tsVal(d.fields.updatedAt),
        });
      }
      posts.sort((a, b) => a.order - b.order);
    }

    const categories: DocCategory[] = [];
    if (catsRes.ok) {
      const rows = (await catsRes.json()) as Array<{ document?: FirestoreDocument }>;
      for (const row of rows) {
        const d = row.document;
        if (!d?.fields) continue;
        const id = strVal(d.fields.id) || docIdFromName(d.name);
        if (!id) continue;
        categories.push({
          id,
          name: strVal(d.fields.name) || id,
          description: strVal(d.fields.description),
          order: numVal(d.fields.order, 1),
        });
      }
      categories.sort((a, b) => a.order - b.order);
    }

    let config: SiteConfig = { ...DEFAULT_SITE_CONFIG };
    if (cfgRes.ok) {
      const d = (await cfgRes.json()) as FirestoreDocument;
      if (d.fields) {
        config = {
          ...DEFAULT_SITE_CONFIG,
          siteName: strVal(d.fields.siteName) || DEFAULT_SITE_CONFIG.siteName,
          tagline: strVal(d.fields.tagline) || DEFAULT_SITE_CONFIG.tagline,
          repoUrl: strVal(d.fields.repoUrl) || DEFAULT_SITE_CONFIG.repoUrl,
          license: strVal(d.fields.license) || DEFAULT_SITE_CONFIG.license,
          adminName: strVal(d.fields.adminName) || DEFAULT_SITE_CONFIG.adminName,
          defaultExportTheme:
            strVal(d.fields.defaultExportTheme) === 'dark' ? 'dark' : 'light',
        };
      }
    }

    cachedSnapshot = { posts, categories, config, fetchedAt: Date.now() };
    return { posts, categories, config };
  } catch {
    return {
      posts: cachedSnapshot?.posts ?? [],
      categories: cachedSnapshot?.categories ?? [],
      config: cachedSnapshot?.config ?? { ...DEFAULT_SITE_CONFIG },
    };
  }
}
