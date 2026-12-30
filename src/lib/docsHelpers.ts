import { Timestamp } from 'firebase/firestore';
import type { DocPost, DocStatus } from '../types/docs';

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

export function makeClientId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}-${rand}`;
}
