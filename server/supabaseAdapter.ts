import type { AuditCategory, SearchMatchSource, SearchResponse, SearchResultItem } from '../src/types/docs.ts';
import type { ServerDocCategory, ServerDocFeedback, ServerDocPost, ServerDocRevision } from './docsStore.ts';

interface SupabaseSearchRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category_id: string;
  category_name: string;
  status: 'published' | 'draft' | 'archived';
  sort_order: number;
  featured: boolean;
  tags: string[];
  author: string;
  updated_at: string;
  score: number;
  match_source: SearchMatchSource;
  snippet: string;
}

const REQUEST_TIMEOUT_MS = 6_000;

function normalizeSupabaseUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Lightweight, zero-dependency server-side Supabase REST & RPC adapter.
 * Connects strictly via server-side environment variables (`SUPABASE_URL` and
 * `SUPABASE_SERVICE_ROLE_KEY`). When unset, `isConfigured()` returns false
 * and the app runs seamlessly on its local persistent store + trigram index.
 */
export class SupabaseAdapter {
  private readonly baseUrl: string | null;
  private readonly serviceKey: string | null;

  constructor() {
    this.baseUrl = normalizeSupabaseUrl(process.env.SUPABASE_URL);
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    this.serviceKey = key && key.length >= 20 ? key : null;
  }

  public isConfigured(): boolean {
    return Boolean(this.baseUrl && this.serviceKey);
  }

  private async request<T>(
    path: string,
    init: { method?: string; body?: unknown; prefer?: string } = {}
  ): Promise<{ ok: boolean; status: number; data?: T }> {
    if (!this.baseUrl || !this.serviceKey) {
      return { ok: false, status: 503 };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        'Content-Type': 'application/json',
      };
      if (init.prefer) headers.Prefer = init.prefer;

      const res = await fetch(`${this.baseUrl}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: controller.signal,
      });

      if (!res.ok) {
        return { ok: false, status: res.status };
      }
      if (res.status === 204) {
        return { ok: true, status: 204 };
      }
      const data = (await res.json().catch(() => undefined)) as T | undefined;
      return { ok: true, status: res.status, data };
    } catch {
      return { ok: false, status: 503 };
    } finally {
      clearTimeout(timer);
    }
  }

  public async searchDocs(params: {
    query: string;
    categoryId?: string;
    tag?: string;
    includeUnpublished: boolean;
    limit: number;
  }): Promise<SearchResponse | null> {
    if (!this.isConfigured()) return null;
    const start = performance.now();
    const res = await this.request<SupabaseSearchRow[]>('/rest/v1/rpc/search_docs', {
      method: 'POST',
      body: {
        query_text: params.query,
        filter_category: params.categoryId || null,
        filter_tag: params.tag || null,
        include_unpublished: params.includeUnpublished,
        max_results: Math.max(1, Math.min(50, params.limit)),
      },
    });
    if (!res.ok || !Array.isArray(res.data)) return null;

    const results: SearchResultItem[] = res.data.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      categoryId: row.category_id,
      categoryName: row.category_name || 'General',
      status: row.status,
      order: row.sort_order,
      featured: Boolean(row.featured),
      tags: Array.isArray(row.tags) ? row.tags : [],
      author: row.author || 'Admin',
      updatedAt: row.updated_at,
      score: Number(row.score) || 0,
      matchSource: row.match_source || 'trigram',
      snippet: row.snippet || row.excerpt,
    }));

    return {
      query: params.query,
      results,
      total: results.length,
      suggestion: null,
      tookMs: Math.max(0.1, Math.round((performance.now() - start) * 100) / 100),
      engine: 'supabase-pg-trgm',
    };
  }

  public async upsertPost(post: ServerDocPost): Promise<boolean> {
    if (!this.isConfigured()) return false;
    const res = await this.request('/rest/v1/doc_posts?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        category_id: post.categoryId,
        status: post.status,
        sort_order: post.order,
        featured: post.featured,
        tags: post.tags,
        content: post.content,
        author: post.author,
        created_at: post.createdAt,
        updated_at: post.updatedAt,
      },
    });
    return res.ok;
  }

  public async deletePost(postId: string): Promise<boolean> {
    if (!this.isConfigured()) return false;
    const res = await this.request(`/rest/v1/doc_posts?id=eq.${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    });
    return res.ok;
  }

  public async insertRevision(rev: ServerDocRevision): Promise<boolean> {
    if (!this.isConfigured()) return false;
    const res = await this.request('/rest/v1/doc_revisions', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        id: rev.id,
        post_id: rev.postId,
        title: rev.title,
        excerpt: rev.excerpt,
        category_id: rev.categoryId,
        status: rev.status,
        tags: rev.tags,
        content: rev.content,
        author: rev.author,
        note: rev.note,
        word_count: rev.wordCount,
        saved_at: rev.savedAt,
      },
    });
    return res.ok;
  }

  public async recordFeedback(postId: string, helpful: boolean): Promise<ServerDocFeedback | null> {
    if (!this.isConfigured()) return null;
    const res = await this.request<Array<{ helpful: number; not_helpful: number }>>(
      '/rest/v1/rpc/record_doc_feedback',
      {
        method: 'POST',
        body: { target_post_id: postId, is_helpful: helpful },
      }
    );
    const row = Array.isArray(res.data) ? res.data[0] : undefined;
    if (!res.ok || !row) return null;
    return { helpful: Number(row.helpful) || 0, notHelpful: Number(row.not_helpful) || 0 };
  }

  public async upsertCategories(categories: ServerDocCategory[]): Promise<boolean> {
    if (!this.isConfigured()) return false;
    const res = await this.request('/rest/v1/doc_categories?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        sort_order: c.order,
      })),
    });
    return res.ok;
  }

  public async insertAuditEvent(event: {
    category: AuditCategory;
    action: string;
    actorId?: string | null;
    actorName: string;
    target?: string;
    summary: string;
    ip?: string;
  }): Promise<boolean> {
    if (!this.isConfigured()) return false;
    const res = await this.request('/rest/v1/audit_events', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        category: event.category,
        action: event.action,
        actor_id: event.actorId ?? null,
        actor_name: event.actorName,
        target: event.target ?? '',
        summary: event.summary,
        ip: event.ip ?? '',
      },
    });
    return res.ok;
  }
}
