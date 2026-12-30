import type { SearchResponse } from '../src/types/docs.ts';
import type { ServerDocCategory, ServerDocPost } from './docsStore.ts';
import {
  buildIndexedEntry,
  scoreIndexedEntries,
  type IndexedDocEntry,
  type TrigramSearchOptions,
} from '../src/lib/trigramSearch.ts';

/**
 * In-memory inverted trigram + token search index for Lumina documentation.
 * Automatically rebuilds only when docs/categories are mutated, giving fast
 * typo-tolerant search when running locally or before Supabase is configured.
 */
export class LocalTrigramSearchIndex {
  private entries: IndexedDocEntry[] = [];
  private vocabulary: Set<string> = new Set();
  private dirty = true;

  public invalidate(): void {
    this.dirty = true;
  }

  public rebuild(posts: ServerDocPost[], categories: ServerDocCategory[]): void {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const nextEntries: IndexedDocEntry[] = [];
    const nextVocab = new Set<string>();

    for (const post of posts) {
      const entry = buildIndexedEntry(post, catMap);
      nextEntries.push(entry);
      for (const word of entry.wordList) {
        if (word.length >= 3) nextVocab.add(word);
      }
    }

    this.entries = nextEntries;
    this.vocabulary = nextVocab;
    this.dirty = false;
  }

  public search(
    posts: ServerDocPost[],
    categories: ServerDocCategory[],
    options: TrigramSearchOptions
  ): SearchResponse {
    const start = performance.now();
    if (this.dirty || this.entries.length !== posts.length) {
      this.rebuild(posts, categories);
    }

    const { results, total, suggestion } = scoreIndexedEntries(
      this.entries,
      this.vocabulary,
      options
    );
    const tookMs = Math.max(0.1, Math.round((performance.now() - start) * 100) / 100);

    return {
      query: (options.query ?? '').trim(),
      results,
      total,
      suggestion,
      tookMs,
      engine: 'local-trigram',
    };
  }
}
