import type { DocCategory, DocPost, SearchMatchSource, SearchResultItem } from '../types/docs.ts';

export interface HighlightSegment {
  text: string;
  matched: boolean;
}

interface ParsedHeading {
  id: string;
  text: string;
  norm: string;
}

export interface IndexedDocEntry {
  post: DocPost;
  categoryName: string;
  titleNorm: string;
  slugNorm: string;
  tagsNorm: string;
  catNorm: string;
  excerptNorm: string;
  contentPlain: string;
  contentNorm: string;
  headings: ParsedHeading[];
  titleTrigrams: Set<string>;
  metaTrigrams: Set<string>;
  contentTrigrams: Set<string>;
  tokens: Set<string>;
  wordList: string[];
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyHeading(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractDocHeadings(md: string): ParsedHeading[] {
  const headings: ParsedHeading[] = [];
  const counts = new Map<string, number>();
  let inFence = false;
  for (const rawLine of md.split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,4})\s+(.+)$/.exec(line);
    if (!match) continue;
    const text = match[2].replace(/`/g, '').replace(/\*\*/g, '').trim();
    if (!text) continue;
    const base = slugifyHeading(text) || 'section';
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count}`;
    headings.push({ id, text, norm: normalizeSearchText(text) });
  }
  return headings;
}

/**
 * Generates PostgreSQL pg_trgm-style padded character trigrams for a string.
 * Each word is padded with two leading spaces and one trailing space.
 */
export function buildTrigrams(input: string): Set<string> {
  const norm = normalizeSearchText(input).replace(/-/g, ' ');
  const grams = new Set<string>();
  if (!norm) return grams;

  const words = norm.split(' ');
  for (const word of words) {
    if (!word) continue;
    const padded = `  ${word} `;
    for (let i = 0; i <= padded.length - 3; i += 1) {
      grams.add(padded.slice(i, i + 3));
    }
  }
  return grams;
}

/**
 * Jaccard similarity between two trigram sets (matches pg_trgm similarity()).
 */
export function trigramSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const gram of smaller) {
    if (larger.has(gram)) shared += 1;
  }
  return shared / (a.size + b.size - shared);
}

/**
 * Fraction of query trigrams found in target trigrams (approximates pg_trgm word_similarity()).
 */
export function trigramCoverage(queryGrams: Set<string>, targetGrams: Set<string>): number {
  if (queryGrams.size === 0 || targetGrams.size === 0) return 0;
  let shared = 0;
  for (const gram of queryGrams) {
    if (targetGrams.has(gram)) shared += 1;
  }
  return shared / queryGrams.size;
}

function tokenize(norm: string): string[] {
  return norm
    .replace(/-/g, ' ')
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function buildIndexedEntry(post: DocPost, catMap: Map<string, string>): IndexedDocEntry {
  const categoryName = catMap.get(post.categoryId) ?? 'General';
  const titleNorm = normalizeSearchText(post.title);
  const slugNorm = normalizeSearchText(post.slug.replace(/-/g, ' '));
  const tagsNorm = normalizeSearchText(post.tags.join(' '));
  const catNorm = normalizeSearchText(categoryName);
  const excerptNorm = normalizeSearchText(post.excerpt);
  const contentPlain = stripMarkdown(post.content);
  const contentNorm = normalizeSearchText(contentPlain);
  const headings = extractDocHeadings(post.content);

  const headingTextAll = headings.map((h) => h.text).join(' ');
  const metaText = `${post.title} ${post.slug.replace(/-/g, ' ')} ${post.tags.join(' ')} ${categoryName} ${post.excerpt} ${headingTextAll}`;
  const allTokens = tokenize(`${metaText} ${contentPlain.slice(0, 6000)}`);
  const tokens = new Set(allTokens);

  return {
    post,
    categoryName,
    titleNorm,
    slugNorm,
    tagsNorm,
    catNorm,
    excerptNorm,
    contentPlain,
    contentNorm,
    headings,
    titleTrigrams: buildTrigrams(`${post.title} ${post.slug.replace(/-/g, ' ')}`),
    metaTrigrams: buildTrigrams(metaText),
    contentTrigrams: buildTrigrams(contentPlain.slice(0, 8000)),
    tokens,
    wordList: Array.from(tokens).slice(0, 120),
  };
}

export function extractSnippet(plain: string, excerpt: string, query: string): string {
  const cleanExcerpt = excerpt.trim();
  const qNorm = normalizeSearchText(query);
  if (!qNorm || !plain) return cleanExcerpt || plain.slice(0, 160);

  const terms = tokenize(qNorm);
  const lowerPlain = plain.toLowerCase();
  let matchIdx = lowerPlain.indexOf(qNorm);
  if (matchIdx === -1) {
    for (const term of terms) {
      const idx = lowerPlain.indexOf(term);
      if (idx >= 0) {
        matchIdx = idx;
        break;
      }
    }
  }
  if (matchIdx === -1) return cleanExcerpt || plain.slice(0, 160);

  const windowSize = 150;
  const start = Math.max(0, matchIdx - 48);
  const end = Math.min(plain.length, start + windowSize);
  const slice = plain.slice(start, end).trim();
  const prefix = start > 0 ? '…' : '';
  const suffix = end < plain.length ? '…' : '';
  return `${prefix}${slice}${suffix}`;
}

export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  const raw = text ?? '';
  if (!raw) return [];
  const terms = Array.from(
    new Set(
      normalizeSearchText(query)
        .replace(/-/g, ' ')
        .split(' ')
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (terms.length === 0) return [{ text: raw, matched: false }];

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = raw.split(regex);
  const termSet = new Set(terms.map((t) => t.toLowerCase()));

  return parts
    .filter((p) => p.length > 0)
    .map((part) => ({
      text: part,
      matched: termSet.has(part.toLowerCase()),
    }));
}

function bestVocabularySuggestion(queryNorm: string, vocab: Iterable<string>): string | null {
  const qTokens = tokenize(queryNorm);
  if (qTokens.length === 0) return null;

  let changed = false;
  const vocabList = Array.from(vocab);
  const suggested = qTokens.map((tok) => {
    if (tok.length < 3 || vocabList.includes(tok)) return tok;
    const tokGrams = buildTrigrams(tok);
    let bestWord = tok;
    let bestScore = 0.42;
    for (const candidate of vocabList) {
      if (Math.abs(candidate.length - tok.length) > 4) continue;
      const sim = trigramSimilarity(tokGrams, buildTrigrams(candidate));
      if (sim > bestScore) {
        bestScore = sim;
        bestWord = candidate;
      }
    }
    if (bestWord !== tok) changed = true;
    return bestWord;
  });

  return changed ? suggested.join(' ') : null;
}

export interface TrigramSearchOptions {
  query?: string;
  categoryId?: string;
  tag?: string;
  includeUnpublished?: boolean;
  limit?: number;
}

export function scoreIndexedEntries(
  entries: IndexedDocEntry[],
  vocabulary: Set<string>,
  options: TrigramSearchOptions
): { results: SearchResultItem[]; total: number; suggestion: string | null } {
  const query = (options.query ?? '').trim();
  const qNorm = normalizeSearchText(query);
  const qTerms = tokenize(qNorm);
  const qGrams = buildTrigrams(qNorm);
  const filterCat = (options.categoryId ?? '').trim().toLowerCase();
  const filterTag = (options.tag ?? '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(50, options.limit ?? 20));

  const filtered = entries.filter((entry) => {
    if (!options.includeUnpublished && entry.post.status !== 'published') return false;
    if (options.includeUnpublished && entry.post.status === 'archived' && !qNorm) return false;
    if (filterCat && entry.post.categoryId.toLowerCase() !== filterCat) return false;
    if (filterTag && !entry.post.tags.some((t) => t.toLowerCase() === filterTag)) return false;
    return true;
  });

  if (!qNorm) {
    const browse = filtered
      .sort((a, b) => Number(b.post.featured) - Number(a.post.featured) || a.post.order - b.post.order)
      .slice(0, limit)
      .map((entry): SearchResultItem => ({
        id: entry.post.id,
        slug: entry.post.slug,
        title: entry.post.title,
        excerpt: entry.post.excerpt,
        categoryId: entry.post.categoryId,
        categoryName: entry.categoryName,
        status: entry.post.status,
        order: entry.post.order,
        featured: entry.post.featured,
        tags: entry.post.tags,
        author: entry.post.author,
        updatedAt: entry.post.updatedAt,
        score: entry.post.featured ? 1 : 0.5,
        matchSource: 'browse',
        snippet: entry.post.excerpt,
      }));
    return { results: browse, total: filtered.length, suggestion: null };
  }

  const scored: SearchResultItem[] = [];

  for (const entry of filtered) {
    let score = 0;
    let source: SearchMatchSource = 'trigram';
    let bestHeading: ParsedHeading | undefined;
    let bestHeadingScore = 0;

    // 1. Exact & prefix matches (highest precision)
    if (entry.titleNorm === qNorm) {
      score += 24;
      source = 'title';
    } else if (entry.titleNorm.startsWith(qNorm)) {
      score += 14;
      source = 'title';
    } else if (entry.titleNorm.includes(qNorm)) {
      score += 10;
      source = 'title';
    }

    if (entry.slugNorm.includes(qNorm)) score += 4.5;
    if (entry.tagsNorm.includes(qNorm)) {
      score += 7.5;
      if (source === 'trigram') source = 'tag';
    }
    if (entry.catNorm.includes(qNorm)) score += 3.5;
    if (entry.excerptNorm.includes(qNorm)) {
      score += 4;
      if (source === 'trigram') source = 'fulltext';
    }
    if (entry.contentNorm.includes(qNorm)) {
      score += 3;
      if (source === 'trigram') source = 'fulltext';
    }

    // 2. Per-term hits + best heading match
    let matchedTerms = 0;
    for (const term of qTerms) {
      let termHit = false;
      if (entry.titleNorm.includes(term)) {
        score += 3.8;
        termHit = true;
      }
      if (entry.tagsNorm.includes(term)) {
        score += 3.0;
        termHit = true;
      }
      if (entry.excerptNorm.includes(term)) {
        score += 1.6;
        termHit = true;
      }
      if (entry.contentNorm.includes(term)) {
        score += 1.1;
        termHit = true;
      }
      if (termHit) matchedTerms += 1;
    }

    if (qTerms.length > 1 && matchedTerms === qTerms.length) {
      score += 4.5;
      if (source === 'trigram') source = 'fulltext';
    }

    for (const heading of entry.headings) {
      if (heading.norm === entry.titleNorm) continue;
      let hs = 0;
      if (heading.norm.includes(qNorm)) hs += 6;
      const hGrams = buildTrigrams(heading.norm);
      hs += trigramCoverage(qGrams, hGrams) * 4;
      const hWords = tokenize(heading.norm);
      for (const term of qTerms) {
        if (heading.norm.includes(term)) {
          hs += 2.2;
        } else if (term.length >= 3) {
          const termGrams = buildTrigrams(term);
          let bestHSim = 0;
          for (const hw of hWords) {
            if (Math.abs(hw.length - term.length) > 4) continue;
            const sim = trigramSimilarity(termGrams, buildTrigrams(hw));
            if (sim > bestHSim) bestHSim = sim;
          }
          if (bestHSim >= 0.42) hs += bestHSim * 3.5;
        }
      }
      if (hs > bestHeadingScore) {
        bestHeadingScore = hs;
        bestHeading = heading;
      }
    }
    if (bestHeading && bestHeadingScore >= 2.0) {
      score += Math.min(bestHeadingScore, 6.5);
      if (source === 'trigram' || source === 'fulltext') source = 'heading';
    }

    // 3. pg_trgm trigram similarity + word coverage (handles typos & fuzzy terms!)
    const titleSim = Math.max(
      trigramSimilarity(qGrams, entry.titleTrigrams),
      trigramCoverage(qGrams, entry.titleTrigrams) * 0.85
    );
    const metaCov = trigramCoverage(qGrams, entry.metaTrigrams);
    const contentCov = trigramCoverage(qGrams, entry.contentTrigrams);

    // Best per-word trigram match handles misspelled multi-word queries cleanly
    let fuzzyWordBonus = 0;
    for (const term of qTerms) {
      if (term.length < 3 || entry.tokens.has(term)) continue;
      const termGrams = buildTrigrams(term);
      let bestTermSim = 0;
      for (const candidate of entry.wordList) {
        if (Math.abs(candidate.length - term.length) > 4) continue;
        const sim = trigramSimilarity(termGrams, buildTrigrams(candidate));
        if (sim > bestTermSim) bestTermSim = sim;
      }
      if (bestTermSim >= 0.36) fuzzyWordBonus += bestTermSim * 4.5;
    }

    score += titleSim * 8.5 + metaCov * 4.2 + contentCov * 2.0 + fuzzyWordBonus;

    // Require minimum relevance threshold so unrelated noise stays out
    const isRelevant =
      score >= 2.6 ||
      entry.titleNorm.includes(qNorm) ||
      entry.tagsNorm.includes(qNorm) ||
      entry.contentNorm.includes(qNorm) ||
      titleSim >= 0.32 ||
      fuzzyWordBonus >= 1.65;

    if (!isRelevant) continue;

    if (entry.post.featured) score += 0.4;

    scored.push({
      id: entry.post.id,
      slug: entry.post.slug,
      title: entry.post.title,
      excerpt: entry.post.excerpt,
      categoryId: entry.post.categoryId,
      categoryName: entry.categoryName,
      status: entry.post.status,
      order: entry.post.order,
      featured: entry.post.featured,
      tags: entry.post.tags,
      author: entry.post.author,
      updatedAt: entry.post.updatedAt,
      score: Math.round(score * 100) / 100,
      matchSource: source,
      snippet: extractSnippet(entry.contentPlain, entry.post.excerpt, query),
      headingId: bestHeading && bestHeadingScore >= 2.0 ? bestHeading.id : undefined,
      headingText: bestHeading && bestHeadingScore >= 2.0 ? bestHeading.text : undefined,
    });
  }

  scored.sort((a, b) => b.score - a.score || Number(b.featured) - Number(a.featured) || a.order - b.order);

  const suggestion =
    scored.length === 0 || (scored[0]?.score ?? 0) < 5
      ? bestVocabularySuggestion(qNorm, vocabulary)
      : null;

  return {
    results: scored.slice(0, limit),
    total: scored.length,
    suggestion: suggestion && suggestion !== qNorm ? suggestion : null,
  };
}

export function quickTrigramSearch(
  posts: DocPost[],
  categories: DocCategory[],
  options: TrigramSearchOptions
): { results: SearchResultItem[]; total: number; suggestion: string | null } {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const entries = posts.map((p) => buildIndexedEntry(p, catMap));
  const vocab = new Set<string>();
  for (const e of entries) {
    for (const w of e.wordList) vocab.add(w);
  }
  return scoreIndexedEntries(entries, vocab, options);
}
