import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { DEFAULT_SITE_CONFIG } from '../data/seedMeta';
import type { DocCategory, DocPost, DocStatus, SiteConfig } from '../types/docs';
import { sanitizeHttpUrl } from './urlSafety';

export const VALID_STATUSES = new Set<DocStatus>(['published', 'draft', 'archived']);
export const MAX_CONTENT_LEN = 250_000;

export function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

export function slugifyId(input: string, fallbackPrefix = 'doc'): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
  return slug || `${fallbackPrefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((t): t is string => typeof t === 'string')
        .map((t) => cleanText(t, 32).toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 12);
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  return cleaned ? cleaned.split(/\s+/).length : 0;
}

export function mapDocCategory(id: string, data: Record<string, unknown>): DocCategory {
  return {
    id,
    name: typeof data.name === 'string' ? data.name : id,
    description: typeof data.description === 'string' ? data.description : '',
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 1,
  };
}

export function mapDocPost(id: string, data: Record<string, unknown>): DocPost {
  return {
    id,
    slug: typeof data.slug === 'string' && data.slug ? data.slug : id,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'getting-started',
    status: VALID_STATUSES.has(data.status as DocStatus) ? (data.status as DocStatus) : 'draft',
    order: typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 1,
    featured: Boolean(data.featured),
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t): t is string => typeof t === 'string').slice(0, 12)
      : [],
    content: typeof data.content === 'string' ? data.content : '',
    author: typeof data.author === 'string' ? data.author : 'Admin',
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export function mapSiteConfig(d: Record<string, unknown>): SiteConfig {
  return {
    siteName: typeof d.siteName === 'string' ? d.siteName : DEFAULT_SITE_CONFIG.siteName,
    tagline: typeof d.tagline === 'string' ? d.tagline : DEFAULT_SITE_CONFIG.tagline,
    repoUrl: sanitizeHttpUrl(
      typeof d.repoUrl === 'string' ? d.repoUrl : '',
      DEFAULT_SITE_CONFIG.repoUrl
    ),
    license: typeof d.license === 'string' ? d.license : DEFAULT_SITE_CONFIG.license,
    adminName: typeof d.adminName === 'string' ? d.adminName : DEFAULT_SITE_CONFIG.adminName,
    defaultExportTheme: d.defaultExportTheme === 'dark' ? 'dark' : 'light',
    adminLockEnabled: false,
    adminPasscodeHash: null,
  };
}

export function makeClientId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rand}`;
}

export async function deletePostSubcollections(db: Firestore, postId: string): Promise<void> {
  // Clean up orphaned revisions in batches (up to 400 per call)
  const revSnap = await getDocs(query(collection(db, 'docPosts', postId, 'revisions'), limit(400)));
  if (!revSnap.empty) {
    const batch = writeBatch(db);
    revSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, 'docFeedback', postId)).catch(() => {});
}
