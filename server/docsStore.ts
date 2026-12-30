import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CATEGORIES, DEFAULT_POSTS, DEFAULT_SITE_CONFIG } from '../src/data/seedDocs.ts';

export type ServerDocStatus = 'published' | 'draft' | 'archived';

export interface ServerDocCategory {
  id: string;
  name: string;
  description: string;
  order: number;
}

export interface ServerDocPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string;
  status: ServerDocStatus;
  order: number;
  featured: boolean;
  tags: string[];
  content: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerSiteConfig {
  siteName: string;
  tagline: string;
  repoUrl: string;
  license: string;
  adminName: string;
  defaultExportTheme: 'light' | 'dark';
  adminLockEnabled: boolean;
  adminPasscodeHash: string | null;
}

export interface ServerDocRevision {
  id: string;
  postId: string;
  title: string;
  excerpt: string;
  categoryId: string;
  status: ServerDocStatus;
  tags: string[];
  content: string;
  author: string;
  note: string;
  savedAt: string;
  wordCount: number;
}

export interface ServerDocFeedback {
  helpful: number;
  notHelpful: number;
}

interface DocsStoreFile {
  version: number;
  posts: ServerDocPost[];
  categories: ServerDocCategory[];
  config: ServerSiteConfig;
  revisions: Record<string, ServerDocRevision[]>;
  feedback: Record<string, ServerDocFeedback>;
}

export interface DocsResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

const VALID_STATUSES = new Set<ServerDocStatus>(['published', 'draft', 'archived']);
const MAX_REVISIONS_PER_POST = 15;
const MAX_CONTENT_BYTES = 250_000;
const MAX_POSTS = 250;
const MAX_CATEGORIES = 30;

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

function sanitizeMarkdown(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').replace(/\u0000/g, '').slice(0, MAX_CONTENT_BYTES);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
}

function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function cloneSeed(): DocsStoreFile {
  return {
    version: 1,
    posts: DEFAULT_POSTS.map((p) => ({ ...p, tags: [...p.tags] })),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    config: { ...DEFAULT_SITE_CONFIG, adminLockEnabled: false, adminPasscodeHash: null },
    revisions: {},
    feedback: {},
  };
}

/**
 * Server-persisted documentation CMS store managing posts, categories, site config,
 * revision snapshots, and reader helpfulness feedback. Enforces strict validation,
 * safe URL checks, and server-side published-only filtering for non-admins.
 */
export class ServerDocsStore {
  private readonly storePath: string;
  private state: DocsStoreFile;

  constructor(baseDir: string = process.cwd()) {
    const dataDir = path.resolve(baseDir, '.data');
    this.storePath = path.join(dataDir, 'docs-store.json');
    this.state = this.load(dataDir);
  }

  private load(dataDir: string): DocsStoreFile {
    try {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      if (!fs.existsSync(this.storePath)) {
        const seeded = cloneSeed();
        this.state = seeded;
        this.save();
        return seeded;
      }
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DocsStoreFile>;
      if (!Array.isArray(parsed.posts) || !Array.isArray(parsed.categories)) {
        const seeded = cloneSeed();
        this.state = seeded;
        this.save();
        return seeded;
      }
      return {
        version: 1,
        posts: parsed.posts,
        categories: parsed.categories,
        config: parsed.config ?? { ...DEFAULT_SITE_CONFIG },
        revisions: parsed.revisions && typeof parsed.revisions === 'object' ? parsed.revisions : {},
        feedback: parsed.feedback && typeof parsed.feedback === 'object' ? parsed.feedback : {},
      };
    } catch {
      return cloneSeed();
    }
  }

  private save(): void {
    const dir = path.dirname(this.storePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.storePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private uniqueSlug(base: string, excludeId?: string): string {
    const root = slugify(base) || `doc-${crypto.randomBytes(3).toString('hex')}`;
    const existing = new Set(
      this.state.posts.filter((p) => p.id !== excludeId).map((p) => p.slug)
    );
    if (!existing.has(root)) return root;
    let n = 2;
    while (existing.has(`${root}-${n}`)) n += 1;
    return `${root}-${n}`;
  }

  private pushRevision(post: ServerDocPost, actorName: string, note: string): void {
    const rev: ServerDocRevision = {
      id: `rev-${crypto.randomUUID()}`,
      postId: post.id,
      title: post.title,
      excerpt: post.excerpt,
      categoryId: post.categoryId,
      status: post.status,
      tags: [...post.tags],
      content: post.content,
      author: sanitizeText(actorName, 60) || post.author,
      note: sanitizeText(note, 140) || 'Saved revision',
      savedAt: new Date().toISOString(),
      wordCount: countWords(post.content),
    };
    const list = this.state.revisions[post.id] ?? [];
    list.unshift(rev);
    if (list.length > MAX_REVISIONS_PER_POST) list.length = MAX_REVISIONS_PER_POST;
    this.state.revisions[post.id] = list;
  }

  private normalizeTags(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    return Array.from(
      new Set(
        raw
          .filter((t): t is string => typeof t === 'string')
          .map((t) => sanitizeText(t, 32).toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 12);
  }

  public getPublicPayload(includeUnpublished: boolean): {
    posts: ServerDocPost[];
    categories: ServerDocCategory[];
    config: ServerSiteConfig;
    feedback: Record<string, ServerDocFeedback>;
  } {
    const visiblePosts = includeUnpublished
      ? this.state.posts
      : this.state.posts.filter((p) => p.status === 'published');

    const safeConfig: ServerSiteConfig = {
      ...this.state.config,
      adminLockEnabled: false,
      adminPasscodeHash: null,
    };

    const sortedPosts = [...visiblePosts].sort((a, b) => a.order - b.order);
    const sortedCats = [...this.state.categories].sort((a, b) => a.order - b.order);
    const feedbackMap: Record<string, ServerDocFeedback> = {};
    for (const post of sortedPosts) {
      feedbackMap[post.id] = this.state.feedback[post.id] ?? { helpful: 0, notHelpful: 0 };
    }

    return { posts: sortedPosts, categories: sortedCats, config: safeConfig, feedback: feedbackMap };
  }

  public getSearchSnapshot(): { posts: ServerDocPost[]; categories: ServerDocCategory[] } {
    return {
      posts: this.state.posts,
      categories: this.state.categories,
    };
  }

  public createPost(input: Record<string, unknown>, actorName: string): DocsResult<ServerDocPost> {
    if (this.state.posts.length >= MAX_POSTS) {
      return { ok: false, status: 400, error: `Maximum document limit (${MAX_POSTS}) reached.` };
    }
    const title = sanitizeText(input.title, 140);
    if (title.length < 2) {
      return { ok: false, status: 400, error: 'Title must be at least 2 characters.' };
    }
    const content = sanitizeMarkdown(input.content);
    if (!content.trim()) {
      return { ok: false, status: 400, error: 'Document content cannot be empty.' };
    }

    const rawCat = sanitizeText(input.categoryId, 64);
    const fallbackCat = this.state.categories[0]?.id ?? 'getting-started';
    const categoryId = this.state.categories.some((c) => c.id === rawCat) ? rawCat : fallbackCat;

    const status: ServerDocStatus = VALID_STATUSES.has(input.status as ServerDocStatus)
      ? (input.status as ServerDocStatus)
      : 'draft';

    const now = new Date().toISOString();
    const maxOrder = this.state.posts.reduce((m, p) => Math.max(m, p.order), 0);
    const order =
      typeof input.order === 'number' && Number.isFinite(input.order)
        ? Math.max(1, Math.min(9999, Math.round(input.order)))
        : maxOrder + 1;

    const post: ServerDocPost = {
      id: `post-${crypto.randomUUID().slice(0, 12)}`,
      slug: this.uniqueSlug(typeof input.slug === 'string' && input.slug.trim() ? input.slug : title),
      title,
      excerpt: sanitizeText(input.excerpt, 360) || title,
      categoryId,
      status,
      order,
      featured: Boolean(input.featured),
      tags: this.normalizeTags(input.tags),
      content,
      author: sanitizeText(input.author, 60) || sanitizeText(actorName, 60) || 'Admin',
      createdAt: now,
      updatedAt: now,
    };

    this.state.posts.push(post);
    this.pushRevision(post, actorName, sanitizeText(input.revisionNote, 140) || 'Initial version');
    this.save();
    return { ok: true, status: 201, data: post };
  }

  public updatePost(
    postId: string,
    input: Record<string, unknown>,
    actorName: string
  ): DocsResult<ServerDocPost> {
    const idx = this.state.posts.findIndex((p) => p.id === postId);
    if (idx === -1) return { ok: false, status: 404, error: 'Document not found.' };

    const existing = this.state.posts[idx];
    const title = input.title !== undefined ? sanitizeText(input.title, 140) : existing.title;
    if (title.length < 2) {
      return { ok: false, status: 400, error: 'Title must be at least 2 characters.' };
    }
    const content = input.content !== undefined ? sanitizeMarkdown(input.content) : existing.content;
    if (!content.trim()) {
      return { ok: false, status: 400, error: 'Document content cannot be empty.' };
    }

    const rawCat = input.categoryId !== undefined ? sanitizeText(input.categoryId, 64) : existing.categoryId;
    const categoryId = this.state.categories.some((c) => c.id === rawCat)
      ? rawCat
      : existing.categoryId;

    const status: ServerDocStatus =
      input.status !== undefined && VALID_STATUSES.has(input.status as ServerDocStatus)
        ? (input.status as ServerDocStatus)
        : existing.status;

    const slugSource =
      typeof input.slug === 'string' && input.slug.trim() ? input.slug : existing.slug || title;

    const updated: ServerDocPost = {
      ...existing,
      slug: this.uniqueSlug(slugSource, existing.id),
      title,
      excerpt: input.excerpt !== undefined ? sanitizeText(input.excerpt, 360) : existing.excerpt,
      categoryId,
      status,
      order:
        typeof input.order === 'number' && Number.isFinite(input.order)
          ? Math.max(1, Math.min(9999, Math.round(input.order)))
          : existing.order,
      featured: input.featured !== undefined ? Boolean(input.featured) : existing.featured,
      tags: input.tags !== undefined ? this.normalizeTags(input.tags) : existing.tags,
      content,
      author: input.author !== undefined ? sanitizeText(input.author, 60) || existing.author : existing.author,
      updatedAt: new Date().toISOString(),
    };

    const note = sanitizeText(input.revisionNote, 140) || 'Updated content';
    this.pushRevision(existing, actorName || existing.author, `Before: ${note}`);
    this.state.posts[idx] = updated;
    this.save();
    return { ok: true, status: 200, data: updated };
  }

  public setPostStatus(
    postId: string,
    status: unknown,
    actorName: string
  ): DocsResult<ServerDocPost> {
    if (!VALID_STATUSES.has(status as ServerDocStatus)) {
      return { ok: false, status: 400, error: 'Invalid document status.' };
    }
    const post = this.state.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, status: 404, error: 'Document not found.' };
    if (post.status !== status) {
      this.pushRevision(post, actorName, `Status changed from ${post.status} to ${status}`);
      post.status = status as ServerDocStatus;
      post.updatedAt = new Date().toISOString();
      this.save();
    }
    return { ok: true, status: 200, data: post };
  }

  public duplicatePost(postId: string, actorName: string): DocsResult<ServerDocPost> {
    const source = this.state.posts.find((p) => p.id === postId);
    if (!source) return { ok: false, status: 404, error: 'Document not found.' };
    return this.createPost(
      {
        title: `${source.title} (Copy)`,
        slug: `${source.slug}-copy`,
        excerpt: source.excerpt,
        categoryId: source.categoryId,
        status: 'draft',
        order: source.order + 1,
        featured: false,
        tags: [...source.tags],
        content: source.content,
        author: actorName,
        revisionNote: `Duplicated from "${source.title}"`,
      },
      actorName
    );
  }

  public deletePost(postId: string): DocsResult<{ deletedId: string; title: string }> {
    const idx = this.state.posts.findIndex((p) => p.id === postId);
    if (idx === -1) return { ok: false, status: 404, error: 'Document not found.' };
    const [removed] = this.state.posts.splice(idx, 1);
    delete this.state.revisions[postId];
    delete this.state.feedback[postId];
    this.save();
    return { ok: true, status: 200, data: { deletedId: removed.id, title: removed.title } };
  }

  public listRevisions(postId: string): ServerDocRevision[] {
    return this.state.revisions[postId] ?? [];
  }

  public restoreRevision(
    postId: string,
    revId: string,
    actorName: string
  ): DocsResult<ServerDocPost> {
    const post = this.state.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, status: 404, error: 'Document not found.' };
    const list = this.state.revisions[postId] ?? [];
    const rev = list.find((r) => r.id === revId);
    if (!rev) return { ok: false, status: 404, error: 'Revision snapshot not found.' };

    this.pushRevision(post, actorName, `Before restoring snapshot from ${rev.savedAt.slice(0, 10)}`);
    post.title = rev.title;
    post.excerpt = rev.excerpt;
    post.categoryId = this.state.categories.some((c) => c.id === rev.categoryId)
      ? rev.categoryId
      : post.categoryId;
    post.tags = [...rev.tags];
    post.content = rev.content;
    post.updatedAt = new Date().toISOString();
    this.save();
    return { ok: true, status: 200, data: post };
  }

  public recordFeedback(postId: string, helpful: boolean): DocsResult<ServerDocFeedback> {
    const post = this.state.posts.find((p) => p.id === postId && p.status === 'published');
    if (!post) return { ok: false, status: 404, error: 'Published document not found.' };
    const current = this.state.feedback[postId] ?? { helpful: 0, notHelpful: 0 };
    if (helpful) current.helpful += 1;
    else current.notHelpful += 1;
    this.state.feedback[postId] = current;
    this.save();
    return { ok: true, status: 200, data: { ...current } };
  }

  public updateCategories(rawCategories: unknown): DocsResult<ServerDocCategory[]> {
    if (!Array.isArray(rawCategories) || rawCategories.length === 0) {
      return { ok: false, status: 400, error: 'Provide at least one category.' };
    }
    const clean: ServerDocCategory[] = [];
    const seen = new Set<string>();
    for (const item of rawCategories.slice(0, MAX_CATEGORIES)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const name = sanitizeText(obj.name, 60);
      if (!name) continue;
      const rawId = slugify(typeof obj.id === 'string' && obj.id.trim() ? obj.id : name);
      if (!rawId || seen.has(rawId)) continue;
      seen.add(rawId);
      clean.push({
        id: rawId,
        name,
        description: sanitizeText(obj.description, 200),
        order:
          typeof obj.order === 'number' && Number.isFinite(obj.order)
            ? Math.max(1, Math.round(obj.order))
            : clean.length + 1,
      });
    }
    if (clean.length === 0) {
      return { ok: false, status: 400, error: 'No valid categories provided.' };
    }
    this.state.categories = clean.sort((a, b) => a.order - b.order);
    this.save();
    return { ok: true, status: 200, data: this.state.categories };
  }

  public updateConfig(input: Record<string, unknown>): DocsResult<ServerSiteConfig> {
    const repoUrl =
      input.repoUrl !== undefined ? sanitizeText(input.repoUrl, 240) : this.state.config.repoUrl;
    if (!isSafeHttpUrl(repoUrl)) {
      return { ok: false, status: 400, error: 'Repository URL must start with https:// or http://.' };
    }
    const siteName =
      input.siteName !== undefined ? sanitizeText(input.siteName, 60) : this.state.config.siteName;
    if (!siteName) {
      return { ok: false, status: 400, error: 'Site name cannot be empty.' };
    }
    this.state.config = {
      siteName,
      tagline:
        input.tagline !== undefined ? sanitizeText(input.tagline, 280) : this.state.config.tagline,
      repoUrl,
      license:
        input.license !== undefined ? sanitizeText(input.license, 40) : this.state.config.license,
      adminName:
        input.adminName !== undefined ? sanitizeText(input.adminName, 60) : this.state.config.adminName,
      defaultExportTheme:
        input.defaultExportTheme === 'dark' || input.defaultExportTheme === 'light'
          ? input.defaultExportTheme
          : this.state.config.defaultExportTheme,
      adminLockEnabled: false,
      adminPasscodeHash: null,
    };
    this.save();
    return { ok: true, status: 200, data: { ...this.state.config } };
  }

  public importPosts(
    rawPosts: unknown,
    mode: 'merge' | 'replace',
    actorName: string
  ): DocsResult<{ count: number; posts: ServerDocPost[] }> {
    if (!Array.isArray(rawPosts) || rawPosts.length === 0) {
      return { ok: false, status: 400, error: 'No documents found in import payload.' };
    }
    const safeMode = mode === 'replace' ? 'replace' : 'merge';
    const nextList: ServerDocPost[] = safeMode === 'replace' ? [] : [...this.state.posts];
    let importedCount = 0;

    for (const raw of rawPosts.slice(0, MAX_POSTS)) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const title = sanitizeText(obj.title, 140);
      const content = sanitizeMarkdown(obj.content);
      if (title.length < 2 || !content.trim()) continue;
      const now = new Date().toISOString();
      const id =
        sanitizeText(obj.id, 64) || `post-${crypto.randomUUID().slice(0, 12)}`;
      const candidate: ServerDocPost = {
        id,
        slug: slugify(typeof obj.slug === 'string' && obj.slug.trim() ? obj.slug : title) || id,
        title,
        excerpt: sanitizeText(obj.excerpt, 360) || title,
        categoryId: this.state.categories.some((c) => c.id === obj.categoryId)
          ? String(obj.categoryId)
          : this.state.categories[0]?.id ?? 'getting-started',
        status: VALID_STATUSES.has(obj.status as ServerDocStatus)
          ? (obj.status as ServerDocStatus)
          : 'draft',
        order:
          typeof obj.order === 'number' && Number.isFinite(obj.order)
            ? Math.max(1, Math.round(obj.order))
            : nextList.length + 1,
        featured: Boolean(obj.featured),
        tags: this.normalizeTags(obj.tags),
        content,
        author: sanitizeText(obj.author, 60) || actorName,
        createdAt: sanitizeText(obj.createdAt, 40) || now,
        updatedAt: now,
      };

      const existingIdx = nextList.findIndex(
        (p) => p.id === candidate.id || p.slug === candidate.slug
      );
      if (existingIdx >= 0 && safeMode === 'merge') {
        nextList[existingIdx] = candidate;
      } else {
        if (nextList.length < MAX_POSTS) nextList.push(candidate);
      }
      importedCount += 1;
    }

    if (importedCount === 0) {
      return { ok: false, status: 400, error: 'Import did not contain any valid documents.' };
    }

    this.state.posts = nextList.sort((a, b) => a.order - b.order);
    this.save();
    return {
      ok: true,
      status: 200,
      data: { count: importedCount, posts: [...this.state.posts] },
    };
  }

  public resetDefaults(): DocsStoreFile {
    this.state = cloneSeed();
    this.save();
    return this.state;
  }
}
