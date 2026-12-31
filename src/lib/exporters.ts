import {
  DocCategory,
  DocPost,
  ExportBundle,
  HeadingItem,
  SiteConfig,
  ThemeMode,
} from '../types/docs';

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

export function computeWordCount(markdown: string): number {
  const cleaned = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_~\-[\]()]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function computeReadTime(markdown: string): number {
  const words = computeWordCount(markdown);
  return Math.max(1, Math.ceil(words / 210));
}

export function formatDateShort(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function extractHeadings(markdown: string): HeadingItem[] {
  const lines = markdown.split('\n');
  const headings: HeadingItem[] = [];
  let inCodeBlock = false;
  const seen = new Map<string, number>();

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const rawText = match[2].replace(/`/g, '').replace(/\*\*/g, '').trim();
      const baseId = slugify(rawText);
      const count = seen.get(baseId) ?? 0;
      seen.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count}`;
      headings.push({ id, text: rawText, level });
    }
  }
  return headings;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvEscape(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string | Blob, filename: string, mimeType: string): void {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatFrontmatterMarkdown(post: DocPost, categoryName: string): string {
  const tagsYaml = post.tags.map((t) => `"${t.replace(/"/g, '')}"`).join(', ');
  return [
    '---',
    `title: "${post.title.replace(/"/g, '\\"')}"`,
    `slug: "${post.slug}"`,
    `category: "${categoryName.replace(/"/g, '\\"')}"`,
    `status: "${post.status}"`,
    `order: ${post.order}`,
    `featured: ${post.featured}`,
    `tags: [${tagsYaml}]`,
    `author: "${post.author.replace(/"/g, '\\"')}"`,
    `createdAt: "${post.createdAt}"`,
    `updatedAt: "${post.updatedAt}"`,
    '---',
    '',
    post.content.trim(),
    '',
  ].join('\n');
}

export function buildExportBundle(
  posts: DocPost[],
  categories: DocCategory[],
  siteConfig: SiteConfig
): ExportBundle {
  return {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    source: siteConfig.repoUrl,
    siteConfig: {
      siteName: siteConfig.siteName,
      tagline: siteConfig.tagline,
      repoUrl: siteConfig.repoUrl,
      license: siteConfig.license,
      adminName: siteConfig.adminName,
      defaultExportTheme: siteConfig.defaultExportTheme,
    },
    categories,
    posts,
  };
}

export function exportAllAsJson(
  posts: DocPost[],
  categories: DocCategory[],
  siteConfig: SiteConfig
): void {
  const bundle = buildExportBundle(posts, categories, siteConfig);
  triggerDownload(
    JSON.stringify(bundle, null, 2),
    `brinsharp-docs-backup-${dateStamp()}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportSinglePostAsJson(post: DocPost): void {
  triggerDownload(
    JSON.stringify(post, null, 2),
    `${slugify(post.slug || post.title)}.json`,
    'application/json;charset=utf-8'
  );
}

export function exportSinglePostAsMarkdown(post: DocPost, categoryName: string): void {
  const md = formatFrontmatterMarkdown(post, categoryName);
  triggerDownload(
    md,
    `${slugify(post.slug || post.title)}.md`,
    'text/markdown;charset=utf-8'
  );
}

function buildCsvString(posts: DocPost[], categories: DocCategory[]): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    'id',
    'title',
    'slug',
    'category',
    'status',
    'order',
    'featured',
    'wordCount',
    'readTimeMinutes',
    'tags',
    'author',
    'createdAt',
    'updatedAt',
    'excerpt',
  ];

  const rows = posts.map((post) => [
    csvEscape(post.id),
    csvEscape(post.title),
    csvEscape(post.slug),
    csvEscape(catMap.get(post.categoryId) ?? post.categoryId),
    csvEscape(post.status),
    csvEscape(post.order),
    csvEscape(post.featured),
    csvEscape(computeWordCount(post.content)),
    csvEscape(computeReadTime(post.content)),
    csvEscape(post.tags.join('; ')),
    csvEscape(post.author),
    csvEscape(post.createdAt),
    csvEscape(post.updatedAt),
    csvEscape(post.excerpt),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportAllAsCsv(posts: DocPost[], categories: DocCategory[]): void {
  const csv = buildCsvString(posts, categories);
  triggerDownload(csv, `brinsharp-docs-inventory-${dateStamp()}.csv`, 'text/csv;charset=utf-8');
}

export function exportAllAsMarkdownBundle(
  posts: DocPost[],
  categories: DocCategory[],
  siteConfig: SiteConfig
): void {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...posts].sort((a, b) => a.order - b.order);

  const toc = sorted
    .map((p, idx) => `${idx + 1}. [${p.title}](#${slugify(p.title)}) — ${catMap.get(p.categoryId) ?? 'General'} (${p.status})`)
    .join('\n');

  const sections = sorted.map((p) => {
    const categoryName = catMap.get(p.categoryId) ?? 'General';
    return [
      `<a id="${slugify(p.title)}"></a>`,
      '',
      `> Category: ${categoryName} · Status: ${p.status} · Updated: ${p.updatedAt.slice(0, 10)} · ${computeReadTime(p.content)} min read`,
      '',
      p.content.trim(),
    ].join('\n');
  });

  const combined = [
    `# ${siteConfig.siteName} Documentation Handbook`,
    '',
    siteConfig.tagline,
    '',
    `- Repository: ${siteConfig.repoUrl}`,
    `- License: ${siteConfig.license}`,
    `- Exported: ${new Date().toISOString()}`,
    `- Total Articles: ${sorted.length}`,
    '',
    '## Table of Contents',
    '',
    toc,
    '',
    '---',
    '',
    sections.join('\n\n---\n\n'),
    '',
  ].join('\n');

  triggerDownload(
    combined,
    `brinsharp-docs-handbook-${dateStamp()}.md`,
    'text/markdown;charset=utf-8'
  );
}

/**
 * Escaped static Markdown-to-HTML converter solely for self-contained export downloads.
 * Every input segment is HTML-escaped before wrapping in safe structural tags.
 */
function renderMarkdownToEscapedHtml(markdown: string): string {
  const lines = markdown.split('\n');
  const out: string[] = [];
  let i = 0;

  const formatInline = (text: string): string => {
    let s = escapeHtml(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/&lt;kbd&gt;([^&]+)&lt;\/kbd&gt;/gi, '<kbd>$1</kbd>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
    return s;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      const lang = escapeHtml(line.trim().slice(3).trim() || 'text');
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(escapeHtml(lines[i]));
        i++;
      }
      i++;
      out.push(`<pre data-lang="${lang}"><code>${codeLines.join('\n')}</code></pre>`);
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const id = slugify(headingMatch[2]);
      out.push(`<h${level} id="${id}">${formatInline(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const headerCells = line.trim().split('|').slice(1, -1).map((c) => c.trim());
      i += 2;
      const bodyRows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().split('|').slice(1, -1).map((c) => c.trim());
        bodyRows.push(`<tr>${cells.map((c) => `<td>${formatInline(c)}</td>`).join('')}</tr>`);
        i++;
      }
      out.push(
        `<table><thead><tr>${headerCells.map((c) => `<th>${formatInline(c)}</th>`).join('')}</tr></thead><tbody>${bodyRows.join('')}</tbody></table>`
      );
      continue;
    }

    if (line.trim().startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${quoteLines.map((q) => `<p>${formatInline(q)}</p>`).join('')}</blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInline(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    if (line.trim() === '---') {
      out.push('<hr />');
      i++;
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    out.push(`<p>${formatInline(line)}</p>`);
    i++;
  }

  return out.join('\n');
}

function buildHtmlDocument(
  title: string,
  subtitle: string,
  tocHtml: string,
  bodyHtml: string,
  theme: ThemeMode,
  repoUrl: string
): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0e1011' : '#f8f9f8';
  const surface = isDark ? '#15181a' : '#ffffff';
  const text = isDark ? '#eef1f1' : '#16191b';
  const muted = isDark ? '#a8b0b3' : '#50575a';
  const border = isDark ? 'rgba(238,241,241,0.14)' : 'rgba(22,25,27,0.12)';
  const codeBg = isDark ? '#1c2023' : '#f0f2f1';
  const accent = isDark ? '#35c2b4' : '#0f6e66';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: ${bg}; color: ${text}; line-height: 1.65; }
  .wrap { max-width: 860px; margin: 0 auto; padding: 48px 24px 80px; }
  .doc-header { border-bottom: 1px solid ${border}; padding-bottom: 24px; margin-bottom: 36px; }
  .doc-header h1 { margin: 0 0 8px; font-size: 32px; letter-spacing: -0.02em; }
  .doc-header p { margin: 0; color: ${muted}; }
  .toc { background: ${surface}; border: 1px solid ${border}; border-radius: 10px; padding: 20px 24px; margin-bottom: 40px; }
  .toc h2 { margin: 0 0 12px; font-size: 14px; font-weight: 600; color: ${muted}; }
  .toc ol { margin: 0; padding-left: 18px; }
  .toc a { color: ${accent}; text-decoration: none; }
  article { background: ${surface}; border: 1px solid ${border}; border-radius: 10px; padding: 32px; margin-bottom: 28px; }
  .meta { font-size: 12px; color: ${muted}; margin-bottom: 16px; }
  h1, h2, h3, h4 { letter-spacing: -0.015em; line-height: 1.3; margin-top: 1.6em; }
  article h1:first-of-type { margin-top: 0; }
  pre { background: ${codeBg}; border: 1px solid ${border}; border-radius: 8px; padding: 14px 16px; overflow-x: auto; font-size: 13px; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; }
  p code, li code, td code { background: ${codeBg}; padding: 2px 5px; border-radius: 4px; }
  kbd { font-family: ui-monospace, monospace; font-size: 12px; border: 1px solid ${border}; padding: 1px 6px; border-radius: 4px; background: ${codeBg}; }
  blockquote { margin: 16px 0; padding: 12px 16px; border: 1px solid ${border}; border-radius: 8px; background: ${codeBg}; color: ${muted}; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid ${border}; }
  th { font-weight: 600; color: ${muted}; }
  a { color: ${accent}; }
  footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid ${border}; font-size: 13px; color: ${muted}; display: flex; justify-content: space-between; }
  @media print { body { background: #fff; color: #0f172a; } article, .toc { border-color: #cbd5e1; break-inside: avoid; } }
</style>
</head>
<body>
  <div class="wrap">
    <div class="doc-header">
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
    </div>
    ${tocHtml}
    ${bodyHtml}
    <footer>
      <span>${escapeHtml(title)}</span>
      <span>Source: <a href="${escapeHtml(repoUrl)}">${escapeHtml(repoUrl)}</a></span>
    </footer>
  </div>
</body>
</html>`;
}

export function exportSinglePostAsHtml(
  post: DocPost,
  categoryName: string,
  siteConfig: SiteConfig,
  theme: ThemeMode
): void {
  const meta = `${escapeHtml(categoryName)} · ${escapeHtml(post.status)} · ${computeReadTime(post.content)} min read · Updated ${escapeHtml(post.updatedAt.slice(0, 10))}`;
  const body = `<article><div class="meta">${meta}</div>${renderMarkdownToEscapedHtml(post.content)}</article>`;
  const html = buildHtmlDocument(post.title, post.excerpt, '', body, theme, siteConfig.repoUrl);
  triggerDownload(html, `${slugify(post.slug || post.title)}.html`, 'text/html;charset=utf-8');
}

export function exportAllAsHtmlHandbook(
  posts: DocPost[],
  categories: DocCategory[],
  siteConfig: SiteConfig,
  theme: ThemeMode
): void {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...posts].sort((a, b) => a.order - b.order);

  const tocHtml = `<nav class="toc"><h2>Table of Contents (${sorted.length} documents)</h2><ol>${sorted
    .map((p) => `<li><a href="#doc-${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a> — ${escapeHtml(catMap.get(p.categoryId) ?? 'General')}</li>`)
    .join('')}</ol></nav>`;

  const bodyHtml = sorted
    .map((p) => {
      const cat = catMap.get(p.categoryId) ?? 'General';
      const meta = `${escapeHtml(cat)} · ${escapeHtml(p.status)} · ${computeReadTime(p.content)} min read · Updated ${escapeHtml(p.updatedAt.slice(0, 10))}`;
      return `<article id="doc-${escapeHtml(p.slug)}"><div class="meta">${meta}</div>${renderMarkdownToEscapedHtml(p.content)}</article>`;
    })
    .join('\n');

  const html = buildHtmlDocument(
    `${siteConfig.siteName} Documentation`,
    siteConfig.tagline,
    tocHtml,
    bodyHtml,
    theme,
    siteConfig.repoUrl
  );
  triggerDownload(html, `brinsharp-docs-handbook-${dateStamp()}.html`, 'text/html;charset=utf-8');
}

export async function exportAllAsZip(
  posts: DocPost[],
  categories: DocCategory[],
  siteConfig: SiteConfig
): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const sorted = [...posts].sort((a, b) => a.order - b.order);

  const docsFolder = zip.folder('docs');
  const indexLines = [
    `# ${siteConfig.siteName} Documentation Archive`,
    '',
    siteConfig.tagline,
    '',
    `Exported on ${new Date().toISOString()} (${sorted.length} documents).`,
    '',
    '## Documents',
    '',
  ];

  for (const post of sorted) {
    const categoryName = catMap.get(post.categoryId) ?? 'General';
    const categoryFolder = slugify(categoryName);
    const fileName = `${String(post.order).padStart(2, '0')}-${slugify(post.slug || post.title)}.md`;
    const mdContent = formatFrontmatterMarkdown(post, categoryName);
    docsFolder?.folder(categoryFolder)?.file(fileName, mdContent);
    indexLines.push(`- **${post.title}** (\`docs/${categoryFolder}/${fileName}\`) — ${post.status}`);
  }

  zip.file('INDEX.md', indexLines.join('\n'));
  zip.file('brinsharp-docs-backup.json', JSON.stringify(buildExportBundle(posts, categories, siteConfig), null, 2));
  zip.file('inventory.csv', buildCsvString(posts, categories));

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `brinsharp-docs-archive-${dateStamp()}.zip`, 'application/zip');
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  posts: DocPost[];
  categories?: DocCategory[];
}

export function parseAndValidateImport(rawText: string): ValidationResult {
  try {
    const parsed = JSON.parse(rawText) as Partial<ExportBundle> | DocPost[];
    const incomingPosts = Array.isArray(parsed) ? parsed : parsed?.posts;

    if (!Array.isArray(incomingPosts) || incomingPosts.length === 0) {
      return { valid: false, error: 'JSON file does not contain a non-empty posts array.', posts: [] };
    }

    const sanitized: DocPost[] = [];
    for (const item of incomingPosts) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.title !== 'string' || !item.title.trim()) continue;
      if (typeof item.content !== 'string') continue;

      const status =
        item.status === 'published' || item.status === 'draft' || item.status === 'archived'
          ? item.status
          : 'draft';

      sanitized.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `post-${crypto.randomUUID()}`,
        slug: typeof item.slug === 'string' && item.slug.trim() ? slugify(item.slug) : slugify(item.title),
        title: item.title.trim().slice(0, 180),
        excerpt: typeof item.excerpt === 'string' ? item.excerpt.trim().slice(0, 400) : '',
        categoryId: typeof item.categoryId === 'string' && item.categoryId.trim() ? item.categoryId.trim() : 'getting-started',
        status,
        order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : sanitized.length + 1,
        featured: Boolean(item.featured),
        tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === 'string').slice(0, 10) : [],
        content: item.content,
        author: typeof item.author === 'string' && item.author.trim() ? item.author.trim() : 'Admin',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
      });
    }

    if (sanitized.length === 0) {
      return { valid: false, error: 'No valid documentation posts were found in the imported file.', posts: [] };
    }

    const incomingCategories =
      !Array.isArray(parsed) && Array.isArray(parsed?.categories) ? parsed.categories : undefined;

    return {
      valid: true,
      posts: sanitized,
      categories: incomingCategories,
    };
  } catch {
    return { valid: false, error: 'Could not parse JSON. Verify the file is a valid UTF-8 JSON export.', posts: [] };
  }
}
