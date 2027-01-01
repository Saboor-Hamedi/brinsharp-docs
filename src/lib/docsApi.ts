import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SITE_CONFIG } from '../data/seedMeta';
import type {
  DocCategory,
  DocFeedback,
  DocFeedbackSuggestion,
  DocPost,
  DocRevision,
  DocStatus,
  DocsPayload,
  FeedbackSuggestionStatus,
  SearchResponse,
  SiteConfig,
} from '../types/docs';
import { authClient } from './auth';
import { invalidateDocsCache, readDocsCache, writeDocsCache } from './docsCache';
import {
  deleteFeedbackSuggestion,
  fetchUserFeedbackVote,
  listFeedbackSuggestions,
  updateFeedbackSuggestionStatus,
  writeAtomicFeedbackVote,
} from './docsFeedback';
import { writeStarterCatalog, type GitHubBrainSyncResult } from './docsSeed';
import {
  MAX_CONTENT_LEN,
  VALID_STATUSES,
  cleanText,
  countWords,
  deletePostSubcollections,
  makeClientId,
  mapDocCategory,
  mapDocPost,
  mapSiteConfig,
  normalizeTags,
  slugifyId,
  toIso,
} from './docsHelpers';
import { logClientError } from './errorLog';
import {
  OperationType,
  auth,
  db,
  formatFirebaseQuotaMessage,
  formatFirestoreLoadMessage,
  handleFirestoreError,
} from './firebase';
import { quickTrigramSearch } from './trigramSearch';
import { sanitizeHttpUrl } from './urlSafety';

export interface DocsApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface DocsFetchPayload extends DocsPayload {
  needsSeed?: boolean;
  fromCache?: boolean;
  loadError?: string | null;
}

/**
 * Cloud Firestore documentation CMS client with localStorage TTL caching,
 * atomic per-user feedback votes, revision cleanup, and explicit error reporting.
 */
export class DocsClient {
  #cachedPosts: DocPost[] = [];
  #cachedCategories: DocCategory[] = [];
  #isUsingBundledSeed = false;

  public isUsingBundledSeed(): boolean {
    return this.#isUsingBundledSeed;
  }

  public async fetchDocs(options?: {
    force?: boolean;
  }): Promise<DocsApiResult<DocsFetchPayload>> {
    // Don't let slow Auth initialization stall public docs forever on refresh
    await Promise.race([
      authClient.waitForReady(),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
    const isAdmin = authClient.isAdmin();

    // Serve fresh local cache to eliminate redundant Firestore reads on quick reloads
    if (!options?.force) {
      const fresh = readDocsCache(isAdmin, false);
      if (fresh) {
        this.#cachedPosts = fresh.posts;
        this.#cachedCategories = fresh.categories;
        this.#isUsingBundledSeed = false;
        return {
          ok: true,
          data: { ...fresh, needsSeed: false, fromCache: true, loadError: null },
        };
      }
    }

    try {
      const postQuery = isAdmin
        ? query(collection(db, 'docPosts'), limit(250))
        : query(collection(db, 'docPosts'), where('status', '==', 'published'), limit(200));

      // Fetch categories, posts, config, and feedback in parallel (3-4x faster load)
      const [catSnap, postSnap, cfgSnap, fbSnap] = await Promise.all([
        getDocs(query(collection(db, 'docCategories'), limit(30))),
        getDocs(postQuery),
        getDoc(doc(db, 'siteConfig', 'main')).catch(() => null),
        getDocs(query(collection(db, 'docFeedback'), limit(200))).catch(() => null),
      ]);

      const categories = catSnap.docs
        .map((d) => mapDocCategory(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);

      const posts = postSnap.docs
        .map((d) => mapDocPost(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);

      let config: SiteConfig = { ...DEFAULT_SITE_CONFIG };
      if (cfgSnap?.exists()) {
        config = mapSiteConfig(cfgSnap.data() as Record<string, unknown>);
      }

      const feedback: Record<string, DocFeedback> = {};
      if (fbSnap) {
        for (const d of fbSnap.docs) {
          const data = d.data();
          feedback[d.id] = {
            helpful: typeof data.helpful === 'number' ? data.helpful : 0,
            notHelpful: typeof data.notHelpful === 'number' ? data.notHelpful : 0,
          };
        }
      }

      if (posts.length === 0 && categories.length === 0) {
        this.#isUsingBundledSeed = false;
        this.#cachedPosts = [];
        this.#cachedCategories = [];
        return {
          ok: true,
          data: {
            posts: [],
            categories: [],
            config,
            feedback,
            needsSeed: true,
            fromCache: false,
            loadError: null,
          },
        };
      }

      const payload: DocsPayload = {
        posts,
        categories,
        config,
        feedback,
      };
      this.#isUsingBundledSeed = false;
      this.#cachedPosts = payload.posts;
      this.#cachedCategories = payload.categories;
      writeDocsCache(isAdmin, payload);

      return {
        ok: true,
        data: { ...payload, needsSeed: false, fromCache: false, loadError: null },
      };
    } catch (error) {
      logClientError('docs.fetchDocs', error);
      const loadError = formatFirestoreLoadMessage(error);
      const stale = readDocsCache(isAdmin, true);
      if (stale) {
        this.#cachedPosts = stale.posts;
        this.#cachedCategories = stale.categories;
        this.#isUsingBundledSeed = false;
        return {
          ok: true,
          data: { ...stale, needsSeed: false, fromCache: true, loadError },
        };
      }
      // Never mask a Firestore error as an empty DB needing seed
      return {
        ok: true,
        data: {
          posts: this.#cachedPosts.filter((p) => (isAdmin ? true : p.status === 'published')),
          categories: this.#cachedCategories,
          config: { ...DEFAULT_SITE_CONFIG },
          feedback: {},
          needsSeed: false,
          fromCache: true,
          loadError,
        },
      };
    }
  }

  public async syncFromGitHubBrain(
    onProgress?: (msg: string) => void
  ): Promise<DocsApiResult<DocsFetchPayload & { syncResult?: GitHubBrainSyncResult }>> {
    const uid = auth.currentUser?.uid;
    if (!uid || !authClient.isAdmin()) {
      return { ok: false, error: 'Sign in as Workspace Admin to sync from GitHub brain/.' };
    }
    const adminName = authClient.getUser()?.name ?? DEFAULT_SITE_CONFIG.adminName;
    const writeRes = await writeStarterCatalog(db, uid, adminName, onProgress);
    if (!writeRes.ok) {
      return writeRes;
    }
    invalidateDocsCache();
    void authClient.recordAuditEvent({
      category: 'content',
      action: 'github_brain_synced',
      target: 'Firestore',
      summary: `Synced ${writeRes.result.syncedPosts} docs, ${writeRes.result.syncedCategories} categories (removed ${writeRes.result.removedPosts} stale docs)`,
    });
    const refreshed = await this.fetchDocs({ force: true });
    if (!refreshed.ok || !refreshed.data) return refreshed;
    return {
      ok: true,
      data: { ...refreshed.data, syncResult: writeRes.result },
    };
  }

  public async seedStarterCatalog(
    onProgress?: (msg: string) => void
  ): Promise<DocsApiResult<DocsFetchPayload & { syncResult?: GitHubBrainSyncResult }>> {
    return this.syncFromGitHubBrain(onProgress);
  }

  public async searchDocs(params: {
    query: string;
    categoryId?: string;
    tag?: string;
    limit?: number;
  }): Promise<DocsApiResult<SearchResponse>> {
    const start = performance.now();
    const { results, total, suggestion } = quickTrigramSearch(
      this.#cachedPosts,
      this.#cachedCategories,
      {
        query: params.query,
        categoryId: params.categoryId,
        tag: params.tag,
        includeUnpublished: authClient.isAdmin(),
        limit: params.limit ?? 16,
      }
    );
    return {
      ok: true,
      data: {
        query: params.query.trim(),
        results,
        total,
        suggestion,
        tookMs: Math.max(0.1, Math.round((performance.now() - start) * 100) / 100),
        engine: 'local-trigram',
      },
    };
  }

  public async getUserFeedbackVote(postId: string): Promise<boolean | null> {
    return fetchUserFeedbackVote(postId);
  }

  public async submitFeedback(
    postId: string,
    helpful: boolean,
    options?: {
      suggestion?: string;
      post?: Pick<DocPost, 'id' | 'title' | 'slug' | 'categoryId'>;
    }
  ): Promise<DocsApiResult<{ feedback: DocFeedback; alreadyVoted?: boolean; suggestionSaved?: boolean }>> {
    return writeAtomicFeedbackVote(postId, helpful, {
      suggestion: options?.suggestion,
      post: options?.post,
      authorName: authClient.getUser()?.name,
    });
  }

  public async listFeedbackSuggestions(): Promise<DocsApiResult<{ suggestions: DocFeedbackSuggestion[] }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    return listFeedbackSuggestions();
  }

  public async updateFeedbackSuggestionStatus(
    id: string,
    status: FeedbackSuggestionStatus
  ): Promise<DocsApiResult<void>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    return updateFeedbackSuggestionStatus(id, status);
  }

  public async deleteFeedbackSuggestion(id: string): Promise<DocsApiResult<void>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    return deleteFeedbackSuggestion(id);
  }

  async #writeRevision(post: DocPost, note: string): Promise<void> {
    const revId = makeClientId('rev');
    const path = `docPosts/${post.id}/revisions/${revId}`;
    try {
      await setDoc(doc(db, 'docPosts', post.id, 'revisions', revId), {
        id: revId,
        postId: post.id,
        title: cleanText(post.title, 140) || 'Untitled',
        excerpt: cleanText(post.excerpt, 360),
        categoryId: post.categoryId,
        status: post.status,
        tags: normalizeTags(post.tags),
        content: post.content.slice(0, MAX_CONTENT_LEN),
        author: cleanText(authClient.getUser()?.name ?? post.author, 60) || 'Admin',
        note: cleanText(note, 140) || 'Saved revision',
        wordCount: countWords(post.content),
        savedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public async createPost(
    input: Omit<DocPost, 'id' | 'createdAt' | 'updatedAt'> & { revisionNote?: string }
  ): Promise<DocsApiResult<{ post: DocPost }>> {
    const uid = auth.currentUser?.uid;
    if (!uid || !authClient.isAdmin()) {
      return { ok: false, error: 'Please sign in as an administrator to create posts.' };
    }
    const title = cleanText(input.title, 140);
    if (title.length < 2) return { ok: false, error: 'Title must be at least 2 characters.' };
    const content = (input.content ?? '').replace(/\r\n/g, '\n').slice(0, MAX_CONTENT_LEN);
    if (!content.trim()) return { ok: false, error: 'Document content cannot be empty.' };

    const id = makeClientId('post');
    const slug = slugifyId(input.slug || title);
    const status: DocStatus = VALID_STATUSES.has(input.status) ? input.status : 'draft';
    const order = Math.max(1, Math.min(9999, Math.round(Number(input.order) || 1)));
    const tags = normalizeTags(input.tags);
    const author = cleanText(input.author || authClient.getUser()?.name, 60) || 'Admin';
    const excerpt = cleanText(input.excerpt, 360) || title;

    const path = `docPosts/${id}`;
    try {
      const catRef = doc(db, 'docCategories', input.categoryId);
      const catSnap = await getDoc(catRef);
      if (!catSnap.exists()) {
        const catMeta = this.#cachedCategories.find((c) => c.id === input.categoryId);
        await setDoc(catRef, {
          id: input.categoryId,
          name: (catMeta?.name ?? input.categoryId).slice(0, 60),
          description: (catMeta?.description ?? '').slice(0, 200),
          order: catMeta?.order ?? 1,
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'docPosts', id), {
        id,
        slug,
        title,
        excerpt,
        categoryId: input.categoryId,
        status,
        order,
        featured: Boolean(input.featured),
        tags,
        content,
        author,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const nowIso = new Date().toISOString();
      const post: DocPost = {
        id,
        slug,
        title,
        excerpt,
        categoryId: input.categoryId,
        status,
        order,
        featured: Boolean(input.featured),
        tags,
        content,
        author,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      this.#cachedPosts = [...this.#cachedPosts.filter((p) => p.id !== id), post];
      this.#isUsingBundledSeed = false;
      invalidateDocsCache();
      void this.#writeRevision(post, input.revisionNote || 'Initial version');
      void authClient.recordAuditEvent({
        category: 'content',
        action: status === 'published' ? 'post_published' : 'post_created',
        target: title,
        summary: `Created ${status} document`,
      });
      return { ok: true, data: { post } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public async updatePost(
    id: string,
    input: Partial<DocPost> & { revisionNote?: string }
  ): Promise<DocsApiResult<{ post: DocPost }>> {
    if (!authClient.isAdmin()) {
      return { ok: false, error: 'Please sign in as an administrator to update posts.' };
    }
    const existing = this.#cachedPosts.find((p) => p.id === id);
    const title = input.title !== undefined ? cleanText(input.title, 140) : existing?.title ?? '';
    if (title.length < 2) return { ok: false, error: 'Title must be at least 2 characters.' };
    const content =
      input.content !== undefined
        ? input.content.replace(/\r\n/g, '\n').slice(0, MAX_CONTENT_LEN)
        : existing?.content ?? '';
    if (!content.trim()) return { ok: false, error: 'Document content cannot be empty.' };

    const slug = slugifyId(input.slug || existing?.slug || title);
    const excerpt = input.excerpt !== undefined ? cleanText(input.excerpt, 360) : existing?.excerpt ?? title;
    const categoryId = input.categoryId ?? existing?.categoryId ?? 'getting-started';
    const status: DocStatus =
      input.status && VALID_STATUSES.has(input.status) ? input.status : existing?.status ?? 'draft';
    const order = Math.max(1, Math.min(9999, Math.round(Number(input.order ?? existing?.order ?? 1))));
    const featured = input.featured !== undefined ? Boolean(input.featured) : Boolean(existing?.featured);
    const tags = input.tags !== undefined ? normalizeTags(input.tags) : existing?.tags ?? [];
    const author = cleanText(input.author ?? existing?.author, 60) || 'Admin';

    const path = `docPosts/${id}`;
    try {
      if (existing) {
        await this.#writeRevision(existing, `Before: ${input.revisionNote || 'Updated content'}`);
      }
      await updateDoc(doc(db, 'docPosts', id), {
        slug,
        title,
        excerpt,
        categoryId,
        status,
        order,
        featured,
        tags,
        content,
        author,
        updatedAt: serverTimestamp(),
      });
      const updated: DocPost = {
        id,
        slug,
        title,
        excerpt,
        categoryId,
        status,
        order,
        featured,
        tags,
        content,
        author,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.#cachedPosts = this.#cachedPosts.map((p) => (p.id === id ? updated : p));
      invalidateDocsCache();
      void authClient.recordAuditEvent({
        category: 'content',
        action: 'post_updated',
        target: title,
        summary: cleanText(input.revisionNote, 140) || `Updated document (${status})`,
      });
      return { ok: true, data: { post: updated } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public async setPostStatus(id: string, status: DocStatus): Promise<DocsApiResult<{ post: DocPost }>> {
    return this.updatePost(id, { status, revisionNote: `Status changed to ${status}` });
  }

  public async duplicatePost(id: string): Promise<DocsApiResult<{ post: DocPost }>> {
    const source = this.#cachedPosts.find((p) => p.id === id);
    if (!source) return { ok: false, error: 'Document not found.' };
    return this.createPost({
      title: `${source.title} (Copy)`.slice(0, 140),
      slug: `${source.slug}-copy`.slice(0, 96),
      excerpt: source.excerpt,
      categoryId: source.categoryId,
      status: 'draft',
      order: source.order + 1,
      featured: false,
      tags: [...source.tags],
      content: source.content,
      author: authClient.getUser()?.name ?? source.author,
      revisionNote: `Duplicated from "${source.title}"`,
    });
  }

  public async deletePost(id: string): Promise<DocsApiResult<{ deletedId: string }>> {
    if (!authClient.isAdmin()) {
      return { ok: false, error: 'Administrator privileges required.' };
    }
    const path = `docPosts/${id}`;
    try {
      await deletePostSubcollections(db, id);
      await deleteDoc(doc(db, 'docPosts', id));
      const target = this.#cachedPosts.find((p) => p.id === id);
      this.#cachedPosts = this.#cachedPosts.filter((p) => p.id !== id);
      invalidateDocsCache();
      void authClient.recordAuditEvent({
        category: 'content',
        action: 'post_deleted',
        target: target?.title ?? id,
        summary: 'Deleted document and revision snapshots',
      });
      return { ok: true, data: { deletedId: id } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public async listRevisions(postId: string): Promise<DocsApiResult<{ revisions: DocRevision[] }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    const path = `docPosts/${postId}/revisions`;
    try {
      const snap = await getDocs(
        query(collection(db, 'docPosts', postId, 'revisions'), orderBy('savedAt', 'desc'), limit(20))
      );
      const revisions: DocRevision[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          postId,
          title: typeof data.title === 'string' ? data.title : 'Untitled',
          excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
          categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'getting-started',
          status: VALID_STATUSES.has(data.status as DocStatus) ? (data.status as DocStatus) : 'draft',
          tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
          content: typeof data.content === 'string' ? data.content : '',
          author: typeof data.author === 'string' ? data.author : 'Admin',
          note: typeof data.note === 'string' ? data.note : 'Saved revision',
          savedAt: toIso(data.savedAt),
          wordCount: typeof data.wordCount === 'number' ? data.wordCount : 0,
        };
      });
      return { ok: true, data: { revisions } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public async restoreRevision(postId: string, revId: string): Promise<DocsApiResult<{ post: DocPost }>> {
    const revPath = `docPosts/${postId}/revisions/${revId}`;
    try {
      const snap = await getDoc(doc(db, 'docPosts', postId, 'revisions', revId));
      if (!snap.exists()) return { ok: false, error: 'Revision snapshot not found.' };
      const data = snap.data();
      return this.updatePost(postId, {
        title: typeof data.title === 'string' ? data.title : undefined,
        excerpt: typeof data.excerpt === 'string' ? data.excerpt : undefined,
        categoryId: typeof data.categoryId === 'string' ? data.categoryId : undefined,
        tags: Array.isArray(data.tags) ? data.tags : undefined,
        content: typeof data.content === 'string' ? data.content : undefined,
        revisionNote: 'Restored from revision history',
      });
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.GET, revPath);
    }
  }

  public async updateCategories(
    categories: DocCategory[]
  ): Promise<DocsApiResult<{ categories: DocCategory[] }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    const clean: DocCategory[] = categories.slice(0, 30).map((c, idx) => ({
      id: slugifyId(c.id || c.name).slice(0, 64),
      name: cleanText(c.name, 60) || 'Category',
      description: cleanText(c.description, 200),
      order: Math.max(1, Math.round(c.order || idx + 1)),
    }));
    const nextIds = new Set(clean.map((c) => c.id));
    const removed = this.#cachedCategories.filter((c) => !nextIds.has(c.id));
    const blocked = removed.find((c) => this.#cachedPosts.some((p) => p.categoryId === c.id));
    if (blocked) {
      return { ok: false, error: `Cannot delete "${blocked.name}" while posts still reference it.` };
    }
    try {
      const existingIds = new Set(this.#cachedCategories.map((c) => c.id));
      const batch = writeBatch(db);
      for (const c of clean) {
        const ref = doc(db, 'docCategories', c.id);
        if (existingIds.has(c.id)) {
          batch.update(ref, {
            name: c.name,
            description: c.description,
            order: c.order,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, { ...c, updatedAt: serverTimestamp() });
        }
      }
      for (const old of removed) {
        batch.delete(doc(db, 'docCategories', old.id));
      }
      await batch.commit();
      this.#cachedCategories = clean;
      invalidateDocsCache();
      return { ok: true, data: { categories: clean } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, 'docCategories');
    }
  }

  public async updateConfig(
    config: Partial<SiteConfig>
  ): Promise<DocsApiResult<{ config: SiteConfig }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    const rawRepoUrl = (config.repoUrl ?? DEFAULT_SITE_CONFIG.repoUrl).trim();
    const safeRepoUrl = rawRepoUrl ? sanitizeHttpUrl(rawRepoUrl, '') : '';
    if (rawRepoUrl && !safeRepoUrl) {
      return { ok: false, error: 'Repository URL must start with https:// or http://.' };
    }
    const next: SiteConfig = {
      siteName: cleanText(config.siteName ?? DEFAULT_SITE_CONFIG.siteName, 60) || 'Brinsharp Docs',
      tagline: cleanText(config.tagline ?? DEFAULT_SITE_CONFIG.tagline, 280),
      repoUrl: safeRepoUrl.slice(0, 240),
      license: cleanText(config.license ?? DEFAULT_SITE_CONFIG.license, 40) || 'MIT',
      adminName: cleanText(config.adminName ?? DEFAULT_SITE_CONFIG.adminName, 60),
      defaultExportTheme: config.defaultExportTheme === 'dark' ? 'dark' : 'light',
      adminLockEnabled: false,
      adminPasscodeHash: null,
    };
    try {
      await setDoc(doc(db, 'siteConfig', 'main'), {
        siteName: next.siteName,
        tagline: next.tagline,
        repoUrl: next.repoUrl,
        license: next.license,
        adminName: next.adminName,
        defaultExportTheme: next.defaultExportTheme,
        updatedAt: serverTimestamp(),
      });
      invalidateDocsCache();
      return { ok: true, data: { config: next } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, 'siteConfig/main');
    }
  }

  public async importPosts(
    posts: DocPost[],
    _mode: 'merge' | 'replace'
  ): Promise<DocsApiResult<{ count: number; posts: DocPost[] }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    let count = 0;
    for (const p of posts.slice(0, 50)) {
      const res = await this.createPost({
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        categoryId: p.categoryId,
        status: p.status,
        order: p.order,
        featured: p.featured,
        tags: p.tags,
        content: p.content,
        author: p.author,
        revisionNote: 'Imported document',
      });
      if (res.ok) count += 1;
    }
    invalidateDocsCache();
    return { ok: true, data: { count, posts: [...this.#cachedPosts] } };
  }

  public async reorderPosts(
    updates: Array<{ id: string; order: number; categoryId?: string }>
  ): Promise<DocsApiResult<{ posts: DocPost[] }>> {
    if (!authClient.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    try {
      const updateMap = new Map(updates.map((u) => [u.id, u]));
      const changed = this.#cachedPosts.filter((p) => {
        const next = updateMap.get(p.id);
        if (!next) return false;
        return next.order !== p.order || (next.categoryId !== undefined && next.categoryId !== p.categoryId);
      });

      if (changed.length > 0) {
        const CHUNK_SIZE = 40;
        for (let i = 0; i < changed.length; i += CHUNK_SIZE) {
          const batch = writeBatch(db);
          for (const p of changed.slice(i, i + CHUNK_SIZE)) {
            const next = updateMap.get(p.id)!;
            const patch: Record<string, unknown> = {
              order: next.order,
              updatedAt: serverTimestamp(),
            };
            if (next.categoryId !== undefined && next.categoryId !== p.categoryId) {
              patch.categoryId = next.categoryId;
            }
            batch.update(doc(db, 'docPosts', p.id), patch);
          }
          await batch.commit();
        }
      }

      const nowIso = new Date().toISOString();
      this.#cachedPosts = this.#cachedPosts
        .map((p) => {
          const next = updateMap.get(p.id);
          if (!next) return p;
          return {
            ...p,
            order: next.order,
            categoryId: next.categoryId ?? p.categoryId,
            updatedAt: nowIso,
          };
        })
        .sort((a, b) => a.order - b.order);

      invalidateDocsCache();
      return { ok: true, data: { posts: [...this.#cachedPosts] } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, 'docPosts/reorder');
    }
  }

  public async resetDefaults(
    onProgress?: (msg: string) => void
  ): Promise<DocsApiResult<DocsFetchPayload & { syncResult?: GitHubBrainSyncResult }>> {
    return this.syncFromGitHubBrain(onProgress);
  }
}

export const docsClient = new DocsClient();
