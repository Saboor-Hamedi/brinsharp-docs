import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { DEFAULT_SITE_CONFIG } from '../data/seedMeta';
import {
  MAX_CONTENT_LEN,
  cleanText,
  deletePostSubcollections,
  normalizeTags,
  slugifyId,
} from './docsHelpers';
import { OperationType, formatFirebaseQuotaMessage, handleFirestoreError } from './firebase';
import { sanitizeHttpUrl } from './urlSafety';

const GITHUB_OWNER = 'Saboor-Hamedi';
const GITHUB_REPO = 'lumina';
const GITHUB_BRANCH = 'master';
const GITHUB_TREE_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/trees/${GITHUB_BRANCH}?recursive=1`;
const JSDELIVR_TREE_URL = `https://data.jsdelivr.com/v1/packages/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/flat`;
const GITHUB_RAW_BASE = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/`;
const JSDELIVR_RAW_BASE = `https://cdn.jsdelivr.net/gh/${GITHUB_OWNER}/${GITHUB_REPO}@${GITHUB_BRANCH}/`;
const FETCH_CONCURRENCY = 3;
const BRAIN_CACHE_TTL_MS = 2 * 60 * 1000;
let cachedBrainFetch: {
  fetchedAt: number;
  files: ParsedBrainFile[];
  categories: DerivedCategory[];
} | null = null;

interface GitHubTreeItem {
  path: string;
  type: 'blob' | 'tree';
  size?: number;
}

interface ParsedBrainFile {
  repoPath: string;
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string;
  order: number;
  featured: boolean;
  tags: string[];
  content: string;
}

interface DerivedCategory {
  id: string;
  name: string;
  description: string;
  order: number;
}

export interface GitHubBrainSyncResult {
  syncedPosts: number;
  syncedCategories: number;
  removedPosts: number;
  removedCategories: number;
}

const FOLDER_CATEGORY_META: Record<string, { id: string; name: string; description: string; order: number }> = {
  'getting-started': {
    id: 'getting-started',
    name: 'Getting Started',
    description: 'Overview, introduction, prompt guide, and shortcuts from brain/.',
    order: 1,
  },
  features: {
    id: 'features',
    name: 'Features & Workspace',
    description: 'Canvas, PDFs, graph, media, links, terminal, zen mode, and recorder.',
    order: 2,
  },
  integrations: {
    id: 'integrations',
    name: 'Integrations & Skill',
    description: 'Telegram bot setup and repository architecture map.',
    order: 3,
  },
  references: {
    id: 'references',
    name: 'Markdown Reference',
    description: 'Syntax guides synced directly from brain/references/.',
    order: 4,
  },
  specs: {
    id: 'specs',
    name: 'Architecture & Specs',
    description: 'Purpose, roadmap, scope, error reference, and changelog from brain/.',
    order: 5,
  },
};

const ROOT_CATEGORY_BY_STEM = new Map<string, string>([
  ['introduction', 'getting-started'],
  ['installation', 'getting-started'],
  ['lumina', 'getting-started'],
  ['how-to-ask-lumina', 'getting-started'],
  ['shortcuts', 'getting-started'],
  ['telegram-bot', 'integrations'],
  ['skill', 'integrations'],
  ['purpose', 'specs'],
  ['changelog', 'specs'],
]);

const PREFERRED_ORDER: string[] = [
  'brain/Introduction.md',
  'brain/installation.md',
  'brain/lumina.md',
  'brain/how-to-ask-lumina.md',
  'brain/shortcuts.md',
  'brain/zen-mode-and-command-palette.md',
  'brain/pdf-and-ai-canvas.md',
  'brain/knowledge-graph.md',
  'brain/images-and-media.md',
  'brain/links.md',
  'brain/terminal.md',
  'brain/backdrop-and-recorder.md',
  'brain/telegram-bot.md',
  'brain/SKILL.md',
  'brain/purpose.md',
  'brain/changelog.md',
];

const FEATURED_PATHS = new Set<string>([
  'brain/Introduction.md',
  'brain/lumina.md',
  'brain/purpose.md',
]);

function humanizeSegment(segment: string): string {
  return segment
    .replace(/\.md$/i, '')
    .replace(/^\d+[-_]/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function stripFrontmatter(raw: string): {
  body: string;
  meta: Record<string, string>;
} {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { body: normalized, meta: {} };

  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && val) meta[key] = val;
  }
  return { body: normalized.slice(match[0].length), meta };
}

function extractTitle(body: string, meta: Record<string, string>, repoPath: string): string {
  const h1 = body.match(/^#\s+(.+)$/m)?.[1];
  const candidate = (h1 || meta.title || meta.name || humanizeSegment(repoPath.split('/').pop() || repoPath))
    .replace(/`+/g, '')
    .replace(/\s+#+\s*$/, '')
    .trim();
  const cleaned = cleanText(candidate, 140);
  return cleaned.length >= 2 ? cleaned : humanizeSegment(repoPath.split('/').pop() || 'Guide').slice(0, 140);
}

function stripMarkdownInline(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, alias) => alias || target)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractExcerpt(body: string, meta: Record<string, string>, fallbackTitle: string): string {
  if (meta.description) {
    const cleaned = cleanText(stripMarkdownInline(meta.description), 360);
    if (cleaned) return cleaned;
  }
  const lines = body.split('\n');
  let inFence = false;
  const collected: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line) {
      if (collected.length > 0) break;
      continue;
    }
    if (
      line.startsWith('#') ||
      line.startsWith('---') ||
      line.startsWith('***') ||
      line.startsWith('|') ||
      line.startsWith('![') ||
      /^[-*+]\s/.test(line) ||
      /^\d+\.\s/.test(line)
    ) {
      if (collected.length > 0) break;
      continue;
    }
    const stripped = line.replace(/^>+\s*/, '').trim();
    if (!stripped) continue;
    collected.push(stripped);
    if (collected.join(' ').length >= 220) break;
  }

  const joined = cleanText(stripMarkdownInline(collected.join(' ')), 360);
  if (joined) return joined;
  return cleanText(fallbackTitle, 360);
}

function resolveDocId(repoPath: string): string {
  const rel = repoPath.replace(/^brain\//, '').replace(/\.md$/i, '');
  const sanitized = rel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `brain-${sanitized}`.slice(0, 128);
}

function resolveDocSlug(repoPath: string, usedSlugs: Set<string>): string {
  const rel = repoPath.replace(/^brain\//, '').replace(/\.md$/i, '');
  const parts = rel.split('/');
  const base = slugifyId(parts.length > 1 ? parts.join('-') : parts[0], 'doc').slice(0, 90);
  let candidate = base;
  let suffix = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${base}-${suffix}`.slice(0, 96);
    suffix += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function resolveCategoryForPath(repoPath: string): DerivedCategory {
  const rel = repoPath.replace(/^brain\//, '');
  const parts = rel.split('/');
  if (parts.length > 1) {
    const folder = parts[0].toLowerCase();
    const known = FOLDER_CATEGORY_META[folder];
    if (known) return known;
    return {
      id: slugifyId(folder, 'section').slice(0, 64),
      name: humanizeSegment(folder).slice(0, 60),
      description: `Documentation synced from brain/${folder}/.`,
      order: 10,
    };
  }
  const stem = parts[0].replace(/\.md$/i, '').toLowerCase();
  const mappedId = ROOT_CATEGORY_BY_STEM.get(stem) ?? 'features';
  return FOLDER_CATEGORY_META[mappedId] ?? FOLDER_CATEGORY_META.features;
}

function resolveRelativePath(fromRepoPath: string, rawTarget: string): string {
  const baseParts = fromRepoPath.split('/').slice(0, -1);
  for (const segment of rawTarget.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') baseParts.pop();
    else baseParts.push(segment);
  }
  return baseParts.join('/');
}

function rewriteInternalMarkdownLinks(
  markdown: string,
  currentRepoPath: string,
  pathToSlug: Map<string, string>
): string {
  return markdown.replace(/\]\(([^)\s]+)\)/g, (full, rawUrl: string) => {
    if (
      rawUrl.startsWith('http://') ||
      rawUrl.startsWith('https://') ||
      rawUrl.startsWith('mailto:') ||
      rawUrl.startsWith('#') ||
      rawUrl.startsWith('/docs/')
    ) {
      return full;
    }
    const [targetPath, hash] = rawUrl.split('#');
    if (!targetPath || !/\.md$/i.test(targetPath)) return full;
    const resolved = resolveRelativePath(currentRepoPath, targetPath);
    const slug =
      pathToSlug.get(resolved) ??
      pathToSlug.get(resolved.toLowerCase());
    if (!slug) return full;
    return `](/docs/${slug}${hash ? `#${hash}` : ''})`;
  });
}

function buildTags(repoPath: string, categoryId: string, meta: Record<string, string>): string[] {
  const raw: string[] = [categoryId];
  const rel = repoPath.replace(/^brain\//, '').replace(/\.md$/i, '').toLowerCase();
  for (const part of rel.split(/[/\-_]+/)) {
    if (part.length >= 2 && !/^\d+$/.test(part)) raw.push(part);
  }
  if (meta.tags) {
    for (const t of meta.tags.split(/[,\s]+/)) {
      if (t.trim()) raw.push(t.trim());
    }
  }
  return normalizeTags(raw);
}

function computeSortRank(
  repoPath: string,
  categoryOrder: number,
  frontmatterOrder?: number
): number {
  if (frontmatterOrder !== undefined && Number.isFinite(frontmatterOrder)) {
    return categoryOrder * 100 + frontmatterOrder;
  }
  const stem = repoPath.split('/').pop()?.replace(/\.md$/i, '') ?? '';
  const numMatch = stem.match(/^(\d+)[-_]/);
  if (numMatch) {
    return categoryOrder * 100 + Number(numMatch[1]);
  }
  const preferredIdx = PREFERRED_ORDER.findIndex(
    (p) => p.toLowerCase() === repoPath.toLowerCase()
  );
  if (preferredIdx >= 0 && repoPath.toLowerCase() !== 'brain/changelog.md') {
    return categoryOrder * 100 + preferredIdx;
  }
  if (repoPath.toLowerCase() === 'brain/changelog.md') {
    return 900;
  }
  return categoryOrder * 100 + 50;
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let attempt = 0;
  while (true) {
    const res = await fetch(url, init);
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      continue;
    }
    return res;
  }
}

async function fetchBrainTreeItems(): Promise<GitHubTreeItem[]> {
  // Try jsDelivr CDN first when GitHub API is rate-limited (no 60/hr unauthenticated IP cap)
  try {
    const treeRes = await fetchWithRetry(GITHUB_TREE_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (treeRes.ok) {
      const treeData = (await treeRes.json()) as { tree?: GitHubTreeItem[] };
      const items = (treeData.tree ?? []).filter(
        (item) =>
          item.type === 'blob' &&
          item.path.startsWith('brain/') &&
          item.path.toLowerCase().endsWith('.md')
      );
      if (items.length > 0) return items;
    }
  } catch {
    // Fall through to jsDelivr CDN
  }

  const cdnRes = await fetchWithRetry(JSDELIVR_TREE_URL);
  if (!cdnRes.ok) {
    throw new Error(`Could not list brain/ files (GitHub & CDN returned ${cdnRes.status}).`);
  }
  const cdnData = (await cdnRes.json()) as { files?: Array<{ name?: string; size?: number }> };
  return (cdnData.files ?? [])
    .filter((f) => typeof f.name === 'string')
    .map((f) => ({
      path: (f.name as string).replace(/^\/+/, ''),
      type: 'blob' as const,
      size: f.size,
    }))
    .filter(
      (item) =>
        item.path.startsWith('brain/') && item.path.toLowerCase().endsWith('.md')
    );
}

async function fetchBrainFileText(repoPath: string): Promise<string> {
  try {
    const res = await fetchWithRetry(`${GITHUB_RAW_BASE}${repoPath}`);
    if (res.ok) return await res.text();
  } catch {
    // Fall through to jsDelivr CDN
  }
  const cdnRes = await fetchWithRetry(`${JSDELIVR_RAW_BASE}${repoPath}`);
  if (!cdnRes.ok) {
    throw new Error(`Failed to download ${repoPath} (${cdnRes.status}).`);
  }
  return await cdnRes.text();
}

async function fetchBrainFilesFromGitHub(
  onProgress?: (msg: string) => void
): Promise<{ files: ParsedBrainFile[]; categories: DerivedCategory[] }> {
  if (cachedBrainFetch && Date.now() - cachedBrainFetch.fetchedAt < BRAIN_CACHE_TTL_MS) {
    return { files: cachedBrainFetch.files, categories: cachedBrainFetch.categories };
  }
  onProgress?.(`Fetching brain/ file tree from ${GITHUB_OWNER}/${GITHUB_REPO}...`);
  const mdItems = await fetchBrainTreeItems();
  if (mdItems.length === 0) {
    throw new Error('No Markdown files were found inside brain/ on GitHub.');
  }

  const usedSlugs = new Set<string>();
  const pathToSlug = new Map<string, string>();
  const metaList = mdItems.map((item) => {
    const slug = resolveDocSlug(item.path, usedSlugs);
    pathToSlug.set(item.path, slug);
    pathToSlug.set(item.path.toLowerCase(), slug);
    return { item, slug, category: resolveCategoryForPath(item.path) };
  });

  const rawContents = new Map<string, string>();
  let downloaded = 0;
  for (let i = 0; i < metaList.length; i += FETCH_CONCURRENCY) {
    const chunk = metaList.slice(i, i + FETCH_CONCURRENCY);
    await Promise.all(
      chunk.map(async ({ item }) => {
        rawContents.set(item.path, await fetchBrainFileText(item.path));
        downloaded += 1;
      })
    );
    onProgress?.(`Downloaded ${downloaded}/${metaList.length} guides from GitHub brain/...`);
  }

  const parsedMeta = new Map<string, { body: string; meta: Record<string, string> }>();
  for (const { item } of metaList) {
    parsedMeta.set(item.path, stripFrontmatter(rawContents.get(item.path) ?? ''));
  }

  const sorted = [...metaList].sort((a, b) => {
    const orderA = Number(parsedMeta.get(a.item.path)?.meta.order);
    const orderB = Number(parsedMeta.get(b.item.path)?.meta.order);
    const rankA = computeSortRank(
      a.item.path,
      a.category.order,
      Number.isFinite(orderA) && parsedMeta.get(a.item.path)?.meta.order !== undefined ? orderA : undefined
    );
    const rankB = computeSortRank(
      b.item.path,
      b.category.order,
      Number.isFinite(orderB) && parsedMeta.get(b.item.path)?.meta.order !== undefined ? orderB : undefined
    );
    if (rankA !== rankB) return rankA - rankB;
    return a.item.path.localeCompare(b.item.path, undefined, { numeric: true });
  });

  const categoryMap = new Map<string, DerivedCategory>();
  const files: ParsedBrainFile[] = sorted.map(({ item, slug, category }, idx) => {
    categoryMap.set(category.id, category);
    const { body, meta } = parsedMeta.get(item.path) ?? { body: '', meta: {} };
    const title = extractTitle(body, meta, item.path);
    const excerpt = extractExcerpt(body, meta, title);
    const rewritten = rewriteInternalMarkdownLinks(body, item.path, pathToSlug)
      .trim()
      .slice(0, MAX_CONTENT_LEN);
    return {
      repoPath: item.path,
      id: resolveDocId(item.path),
      slug,
      title,
      excerpt,
      categoryId: category.id,
      order: idx + 1,
      featured: FEATURED_PATHS.has(item.path),
      tags: buildTags(item.path, category.id, meta),
      content: rewritten || `# ${title}`,
    };
  });

  const categories = Array.from(categoryMap.values()).sort((a, b) => a.order - b.order);
  cachedBrainFetch = { fetchedAt: Date.now(), files, categories };
  return { files, categories };
}

/**
 * Fetches all live Markdown documentation from GitHub `Saboor-Hamedi/lumina/tree/master/brain`,
 * writes categories/posts/siteConfig to Cloud Firestore, and removes stale docs & categories
 * that no longer exist in `brain/`.
 */
export async function syncGitHubBrainToFirestore(
  db: Firestore,
  uid: string,
  adminName: string,
  onProgress?: (msg: string) => void
): Promise<{ ok: true; result: GitHubBrainSyncResult } | { ok: false; error: string }> {
  let stage: 'docCategories' | 'docPosts' = 'docCategories';
  try {
    const { files, categories } = await fetchBrainFilesFromGitHub(onProgress);
    const nextCatIds = new Set(categories.map((c) => c.id));
    const nextPostIds = new Set(files.map((f) => f.id));

    onProgress?.('Checking existing Firestore records...');
    const [existingCatSnap, existingPostSnap] = await Promise.all([
      getDocs(query(collection(db, 'docCategories'), limit(100))),
      getDocs(query(collection(db, 'docPosts'), limit(250))),
    ]);
    const existingCatIds = new Set(existingCatSnap.docs.map((d) => d.id));
    const existingPostsById = new Map(
      existingPostSnap.docs.map((d) => [d.id, d.data() as Record<string, unknown>])
    );
    const existingPostIds = new Set(existingPostsById.keys());
    const maxExistingOrder = existingPostSnap.docs.reduce((max, d) => {
      const o = d.data().order;
      return typeof o === 'number' && Number.isFinite(o) ? Math.max(max, o) : max;
    }, 0);

    // Step 1: Commit categories & siteConfig first so docPosts create rules pass exists() checks
    onProgress?.(`Writing ${categories.length} categories to Firestore...`);
    const catBatch = writeBatch(db);
    for (const cat of categories) {
      if (existingCatIds.has(cat.id)) {
        // Preserve admin-customized category name, description, and order
        continue;
      }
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
      repoUrl: sanitizeHttpUrl(DEFAULT_SITE_CONFIG.repoUrl, '').slice(0, 240),
      license: DEFAULT_SITE_CONFIG.license.slice(0, 40),
      adminName: (adminName || DEFAULT_SITE_CONFIG.adminName).slice(0, 60),
      defaultExportTheme: DEFAULT_SITE_CONFIG.defaultExportTheme,
      updatedAt: serverTimestamp(),
    });
    await catBatch.commit();

    // Step 2: Upsert all GitHub brain/ posts in safe chunks (preserving dynamic order!)
    stage = 'docPosts';
    const authorName = cleanText(adminName || DEFAULT_SITE_CONFIG.adminName, 60) || 'Admin';
    let nextNewOrder = maxExistingOrder + 1;
    const CHUNK_SIZE = 20;
    for (let i = 0; i < files.length; i += CHUNK_SIZE) {
      const chunk = files.slice(i, i + CHUNK_SIZE);
      onProgress?.(`Writing docs ${i + 1}-${Math.min(i + chunk.length, files.length)} of ${files.length}...`);
      const postBatch = writeBatch(db);
      for (const file of chunk) {
        const postRef = doc(db, 'docPosts', file.id);
        const existingData = existingPostsById.get(file.id);
        if (existingData) {
          // Existing post: update content/metadata, preserve admin's dynamic order, category, status, featured
          postBatch.update(postRef, {
            slug: file.slug,
            title: file.title,
            excerpt: file.excerpt,
            tags: file.tags,
            content: file.content,
            author: authorName,
            updatedAt: serverTimestamp(),
          });
        } else {
          const assignedOrder = maxExistingOrder > 0 ? nextNewOrder++ : file.order;
          postBatch.set(postRef, {
            id: file.id,
            slug: file.slug,
            title: file.title,
            excerpt: file.excerpt,
            categoryId: file.categoryId,
            status: 'published' as const,
            order: assignedOrder,
            featured: file.featured,
            tags: file.tags,
            content: file.content,
            author: authorName,
            authorUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await postBatch.commit();
    }

    // Step 3: Remove stale posts not present in GitHub brain/ (plus subcollections)
    const stalePostIds = Array.from(existingPostIds).filter((id) => !nextPostIds.has(id));
    if (stalePostIds.length > 0) {
      onProgress?.(`Removing ${stalePostIds.length} stale documents...`);
      for (const staleId of stalePostIds) {
        await deletePostSubcollections(db, staleId);
      }
      for (let i = 0; i < stalePostIds.length; i += 40) {
        const delBatch = writeBatch(db);
        for (const staleId of stalePostIds.slice(i, i + 40)) {
          delBatch.delete(doc(db, 'docPosts', staleId));
        }
        await delBatch.commit();
      }
    }

    // Step 4: Remove only stale categories that are NOT used by any synced/existing post
    stage = 'docCategories';
    const usedCatIds = new Set<string>();
    for (const file of files) {
      const existingData = existingPostsById.get(file.id);
      const activeCatId =
        existingData && typeof existingData.categoryId === 'string' && existingData.categoryId
          ? existingData.categoryId
          : file.categoryId;
      usedCatIds.add(activeCatId);
    }
    const staleCatIds = Array.from(existingCatIds).filter(
      (id) => !nextCatIds.has(id) && !usedCatIds.has(id)
    );
    if (staleCatIds.length > 0) {
      const delCatBatch = writeBatch(db);
      for (const staleId of staleCatIds) {
        delCatBatch.delete(doc(db, 'docCategories', staleId));
      }
      await delCatBatch.commit();
    }

    return {
      ok: true,
      result: {
        syncedPosts: files.length,
        syncedCategories: categories.length,
        removedPosts: stalePostIds.length,
        removedCategories: staleCatIds.length,
      },
    };
  } catch (error) {
    const quotaMsg = formatFirebaseQuotaMessage(error);
    if (quotaMsg) return { ok: false, error: quotaMsg };
    if (error instanceof Error && error.message.includes('GitHub')) {
      return { ok: false, error: error.message };
    }
    if (error instanceof Error && error.message.includes('No Markdown files')) {
      return { ok: false, error: error.message };
    }
    if (error instanceof Error && error.message.includes('Failed to download')) {
      return { ok: false, error: error.message };
    }
    handleFirestoreError(error, OperationType.WRITE, stage);
  }
}
