import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATEGORIES, DEFAULT_POSTS, DEFAULT_SITE_CONFIG } from '../data/seedDocs';
import type {
  DocCategory,
  DocFeedback,
  DocPost,
  DocRevision,
  DocStatus,
  DocsPayload,
  SearchResponse,
  SiteConfig,
} from '../types/docs';
import { authClient } from './auth';
import {
  MAX_CONTENT_LEN,
  VALID_STATUSES,
  cleanText,
  countWords,
  makeClientId,
  mapDocPost,
  normalizeTags,
  slugifyId,
  toIso,
} from './docsHelpers';
import {
  OperationType,
  auth,
  db,
  formatFirebaseQuotaMessage,
  handleFirestoreError,
} from './firebase';
import { quickTrigramSearch } from './trigramSearch';

export interface DocsApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/**
 * Cloud Firestore documentation CMS client.
 * Reads published posts for guests and full catalog for admins; keeps trigram search
 * entirely client-side to eliminate per-keystroke Firestore read charges.
 */
export class DocsClient {
  #cachedPosts: DocPost[] = DEFAULT_POSTS.map((p) => ({ ...p, tags: [...p.tags] }));
  #cachedCategories: DocCategory[] = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  #isUsingBundledSeed = true;

  public isUsingBundledSeed(): boolean {
    return this.#isUsingBundledSeed;
  }

  public async fetchDocs(): Promise<DocsApiResult<DocsPayload & { needsSeed?: boolean }>> {
    await authClient.waitForReady();
    const isAdmin = authClient.isAdmin();

    try {
      // Categories
      const catSnap = await getDocs(query(collection(db, 'docCategories'), limit(30)));
      const categories: DocCategory[] = catSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: typeof data.name === 'string' ? data.name : d.id,
            description: typeof data.description === 'string' ? data.description : '',
            order: typeof data.order === 'number' ? data.order : 1,
          };
        })
        .sort((a, b) => a.order - b.order);

      // Posts (published-only query for guests/members so rules enforce RBAC)
      const postQuery = isAdmin
        ? query(collection(db, 'docPosts'), limit(250))
        : query(collection(db, 'docPosts'), where('status', '==', 'published'), limit(200));
      const postSnap = await getDocs(postQuery);
      const posts = postSnap.docs
        .map((d) => mapDocPost(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.order - b.order);

      // Site Config
      let config: SiteConfig = { ...DEFAULT_SITE_CONFIG };
      const cfgSnap = await getDoc(doc(db, 'siteConfig', 'main')).catch(() => null);
      if (cfgSnap?.exists()) {
        const d = cfgSnap.data();
        config = {
          siteName: typeof d.siteName === 'string' ? d.siteName : DEFAULT_SITE_CONFIG.siteName,
          tagline: typeof d.tagline === 'string' ? d.tagline : DEFAULT_SITE_CONFIG.tagline,
          repoUrl: typeof d.repoUrl === 'string' ? d.repoUrl : DEFAULT_SITE_CONFIG.repoUrl,
          license: typeof d.license === 'string' ? d.license : DEFAULT_SITE_CONFIG.license,
          adminName: typeof d.adminName === 'string' ? d.adminName : DEFAULT_SITE_CONFIG.adminName,
          defaultExportTheme: d.defaultExportTheme === 'dark' ? 'dark' : 'light',
          adminLockEnabled: false,
          adminPasscodeHash: null,
        };
      }

      // Feedback totals
      const feedback: Record<string, DocFeedback> = {};
      const fbSnap = await getDocs(query(collection(db, 'docFeedback'), limit(200))).catch(() => null);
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
        this.#isUsingBundledSeed = true;
        this.#cachedPosts = DEFAULT_POSTS.map((p) => ({ ...p, tags: [...p.tags] }));
        this.#cachedCategories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
        return {
          ok: true,
          data: {
            posts: isAdmin ? this.#cachedPosts : this.#cachedPosts.filter((p) => p.status === 'published'),
            categories: this.#cachedCategories,
            config,
            feedback,
            needsSeed: true,
          },
        };
      }

      this.#isUsingBundledSeed = false;
      this.#cachedPosts = posts;
      this.#cachedCategories = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
      return {
        ok: true,
        data: {
          posts,
          categories: this.#cachedCategories,
          config,
          feedback,
          needsSeed: false,
        },
      };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      // Return bundled read-only catalog if rules block or network fails transiently
      return {
        ok: true,
        data: {
          posts: this.#cachedPosts.filter((p) => p.status === 'published'),
          categories: this.#cachedCategories,
          config: { ...DEFAULT_SITE_CONFIG },
          feedback: {},
          needsSeed: true,
        },
      };
    }
  }

  public async seedStarterCatalog(): Promise<DocsApiResult<DocsPayload>> {
    const uid = auth.currentUser?.uid;
    if (!uid || !authClient.isAdmin()) {
      return { ok: false, error: 'Sign in as Workspace Admin to initialize Firestore.' };
    }
    try {
      // Batch 1: commit categories first so docPosts create exists() check passes
      const catBatch = writeBatch(db);
      for (const cat of DEFAULT_CATEGORIES) {
        catBatch.set(doc(db, 'docCategories', cat.id), {
          id: cat.id,
          name: cat.name.slice(0, 60),
          description: cat.description.slice(0, 200),
          order: Math.max(1, Math.round(cat.order)),
          updatedAt: serverTimestamp(),
        });
      }
      catBatch.set(doc(db, 'siteConfig', 'main'), {
        siteName: DEFAULT_SITE_CONFIG.siteName.slice(0, 60),
        tagline: DEFAULT_SITE_CONFIG.tagline.slice(0, 280),
        repoUrl: DEFAULT_SITE_CONFIG.repoUrl.slice(0, 240),
        license: DEFAULT_SITE_CONFIG.license.slice(0, 40),
        adminName: (authClient.getUser()?.name ?? DEFAULT_SITE_CONFIG.adminName).slice(0, 60),
        defaultExportTheme: DEFAULT_SITE_CONFIG.defaultExportTheme,
        updatedAt: serverTimestamp(),
      });
      await catBatch.commit();

      // Batch 2: seed starter docs (bounded <= 10 for quota efficiency on one click; full catalog up to seed size)
      const postBatch = writeBatch(db);
      for (const post of DEFAULT_POSTS) {
        postBatch.set(doc(db, 'docPosts', post.id), {
          id: post.id,
          slug: slugifyId(post.slug || post.title),
          title: post.title.slice(0, 140),
          excerpt: post.excerpt.slice(0, 360),
          categoryId: post.categoryId,
          status: post.status,
          order: Math.max(1, Math.round(post.order)),
          featured: Boolean(post.featured),
          tags: normalizeTags(post.tags),
          content: post.content.slice(0, MAX_CONTENT_LEN),
          author: (post.author || 'Admin').slice(0, 60),
          authorUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await postBatch.commit();
      void authClient.recordAuditEvent({
        category: 'content',
        action: 'catalog_seeded',
        target: 'Firestore',
        summary: `Initialized catalog with ${DEFAULT_POSTS.length} docs and ${DEFAULT_CATEGORIES.length} categories`,
      });
      return this.fetchDocs();
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, 'docPosts');
    }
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

  public async submitFeedback(
    postId: string,
    helpful: boolean
  ): Promise<DocsApiResult<{ feedback: DocFeedback }>> {
    if (!auth.currentUser) {
      return { ok: false, error: 'Please sign in with Google to submit feedback.' };
    }
    const path = `docFeedback/${postId}`;
    const ref = doc(db, 'docFeedback', postId);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          postId,
          helpful: helpful ? 1 : 0,
          notHelpful: helpful ? 0 : 1,
          updatedAt: serverTimestamp(),
        });
        return {
          ok: true,
          data: { feedback: { helpful: helpful ? 1 : 0, notHelpful: helpful ? 0 : 1 } },
        };
      }
      await updateDoc(ref, {
        [helpful ? 'helpful' : 'notHelpful']: increment(1),
        updatedAt: serverTimestamp(),
      });
      const updated = await getDoc(ref);
      const data = updated.data() ?? {};
      return {
        ok: true,
        data: {
          feedback: {
            helpful: typeof data.helpful === 'number' ? data.helpful : 0,
            notHelpful: typeof data.notHelpful === 'number' ? data.notHelpful : 0,
          },
        },
      };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, path);
    }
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
      // Ensure category document exists before creating post
      const catRef = doc(db, 'docCategories', input.categoryId);
      const catSnap = await getDoc(catRef);
      if (!catSnap.exists()) {
        const catMeta = DEFAULT_CATEGORIES.find((c) => c.id === input.categoryId);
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

  public async setPostStatus(
    id: string,
    status: DocStatus
  ): Promise<DocsApiResult<{ post: DocPost }>> {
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
      await deleteDoc(doc(db, 'docPosts', id));
      await deleteDoc(doc(db, 'docFeedback', id)).catch(() => {});
      const target = this.#cachedPosts.find((p) => p.id === id);
      this.#cachedPosts = this.#cachedPosts.filter((p) => p.id !== id);
      void authClient.recordAuditEvent({
        category: 'content',
        action: 'post_deleted',
        target: target?.title ?? id,
        summary: 'Deleted document',
      });
      return { ok: true, data: { deletedId: id } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public async listRevisions(postId: string): Promise<DocsApiResult<{ revisions: DocRevision[] }>> {
    if (!authClient.isAdmin()) {
      return { ok: false, error: 'Administrator privileges required.' };
    }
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

  public async restoreRevision(
    postId: string,
    revId: string
  ): Promise<DocsApiResult<{ post: DocPost }>> {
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
    try {
      const batch = writeBatch(db);
      const clean: DocCategory[] = categories.slice(0, 30).map((c, idx) => ({
        id: slugifyId(c.id || c.name).slice(0, 64),
        name: cleanText(c.name, 60) || 'Category',
        description: cleanText(c.description, 200),
        order: Math.max(1, Math.round(c.order || idx + 1)),
      }));
      for (const c of clean) {
        batch.set(doc(db, 'docCategories', c.id), { ...c, updatedAt: serverTimestamp() });
      }
      await batch.commit();
      this.#cachedCategories = clean;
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
    const next: SiteConfig = {
      siteName: cleanText(config.siteName ?? DEFAULT_SITE_CONFIG.siteName, 60) || 'Lumina Docs',
      tagline: cleanText(config.tagline ?? DEFAULT_SITE_CONFIG.tagline, 280),
      repoUrl: cleanText(config.repoUrl ?? DEFAULT_SITE_CONFIG.repoUrl, 240),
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
    return { ok: true, data: { count, posts: [...this.#cachedPosts] } };
  }

  public async resetDefaults(): Promise<DocsApiResult<DocsPayload>> {
    return this.seedStarterCatalog();
  }
}

export const docsClient = new DocsClient();
