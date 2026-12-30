import { useEffect, useRef, useState } from 'react';
import { Eye, Columns2, PenLine, Save, X } from 'lucide-react';
import { computeReadTime, computeWordCount, slugify } from '../lib/exporters';
import { MarkdownRenderer } from '../lib/markdown';
import { DocCategory, DocPost, DocStatus } from '../types/docs';
import { LuminaDropdown } from './LuminaDropdown';

interface PostEditorModalProps {
  open: boolean;
  post: DocPost | null;
  categories: DocCategory[];
  defaultAuthor: string;
  nextOrder: number;
  onSave: (post: DocPost) => void;
  onClose: () => void;
}

export function PostEditorModal({
  open,
  post,
  categories,
  defaultAuthor,
  nextOrder,
  onSave,
  onClose,
}: PostEditorModalProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<DocStatus>('draft');
  const [order, setOrder] = useState(1);
  const [featured, setFeatured] = useState(false);
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');
  const [viewMode, setViewMode] = useState<'split' | 'write' | 'preview'>('split');
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (post) {
      setTitle(post.title);
      setSlug(post.slug);
      setSlugTouched(true);
      setExcerpt(post.excerpt);
      setCategoryId(post.categoryId);
      setStatus(post.status);
      setOrder(post.order);
      setFeatured(post.featured);
      setTagsText(post.tags.join(', '));
      setContent(post.content);
    } else {
      setTitle('');
      setSlug('');
      setSlugTouched(false);
      setExcerpt('');
      setCategoryId(categories[0]?.id ?? 'getting-started');
      setStatus('draft');
      setOrder(nextOrder);
      setFeatured(false);
      setTagsText('');
      setContent('# New Documentation Article\n\nWrite a concise introduction explaining what this guide covers.\n\n## Overview\n\nAdd technical details, code snippets, or tables here.\n');
    }
  }, [open, post, categories, nextOrder]);

  const handleSave = () => {
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (!content.trim()) {
      setError('Post content cannot be empty.');
      return;
    }
    const now = new Date().toISOString();
    const tags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10);

    const saved: DocPost = {
      id: post?.id ?? `post-${crypto.randomUUID()}`,
      slug: slugify(slug.trim() || title.trim()),
      title: title.trim(),
      excerpt: excerpt.trim() || title.trim(),
      categoryId: categoryId || categories[0]?.id || 'getting-started',
      status,
      order: Number.isFinite(order) ? order : nextOrder,
      featured,
      tags,
      content,
      author: post?.author ?? defaultAuthor,
      createdAt: post?.createdAt ?? now,
      updatedAt: now,
    };
    onSave(saved);
  };

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const updated =
      content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(updated);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  if (!open) return null;

  const words = computeWordCount(content);
  const readTime = computeReadTime(content);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--page)]"
      role="dialog"
      aria-modal="true"
      aria-label={post ? 'Edit documentation post' : 'Create documentation post'}
    >
      {/* Top Editor Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--surface)] px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-lg p-1.5 text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="truncate font-display text-sm font-semibold text-[var(--text)]">
            {post ? `Editing: ${post.title}` : 'New Documentation Post'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 sm:flex">
            {[
              { id: 'write', label: 'Write', icon: PenLine },
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'preview', label: 'Preview', icon: Eye },
            ].map((mode) => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id as 'split' | 'write' | 'preview')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === mode.id
                      ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Post</span>
          </button>
        </div>
      </div>

      {/* Metadata Strip */}
      <div className="shrink-0 border-b border-[var(--line)] bg-[var(--gallery)] px-4 py-3 sm:px-6">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              placeholder="Article title"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
              Slug
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              placeholder="url-slug"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
              Category
            </label>
            <LuminaDropdown
              ariaLabel="Post category"
              value={categoryId}
              onChange={(val) => setCategoryId(val)}
              fullWidth
              size="sm"
              options={categories.map((cat) => ({
                value: cat.id,
                label: cat.name,
                description: cat.description || undefined,
              }))}
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
              Status
            </label>
            <LuminaDropdown<DocStatus>
              ariaLabel="Post status"
              value={status}
              onChange={(val) => setStatus(val)}
              fullWidth
              size="sm"
              searchable={false}
              options={[
                { value: 'published', label: 'Published', swatch: '#34d399', description: 'Visible in docs index' },
                { value: 'draft', label: 'Draft', swatch: '#fbbf24', description: 'Hidden work in progress' },
                { value: 'archived', label: 'Archived', swatch: '#6a7276', description: 'Kept for reference' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 md:col-span-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                Order
              </label>
              <input
                type="number"
                value={order}
                onChange={(e) => setOrder(Number(e.target.value))}
                className="tabular-nums w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-end gap-1.5 pb-1.5 text-xs text-[var(--muted)]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[var(--line-strong)] bg-[var(--soft)] text-[var(--signal)] focus:ring-[var(--signal)]"
              />
              <span>Featured</span>
            </label>
          </div>

          <div className="md:col-span-8">
            <input
              type="text"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Short summary shown in documentation index and search results..."
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma-separated, e.g. rust, tauri)"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="mx-auto mt-2 max-w-7xl text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      {/* Main Editor / Preview Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {(viewMode === 'write' || viewMode === 'split') && (
          <div
            className={`flex min-h-0 flex-col border-[var(--line)] ${
              viewMode === 'write' ? 'lg:col-span-2' : 'lg:border-r'
            }`}
          >
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--soft)]/60 px-4 py-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: 'H2', action: () => insertSnippet('\n## ', '\n', 'Heading') },
                  { label: 'H3', action: () => insertSnippet('\n### ', '\n', 'Subheading') },
                  { label: 'Bold', action: () => insertSnippet('**', '**', 'bold text') },
                  { label: 'Italic', action: () => insertSnippet('*', '*', 'italic text') },
                  { label: 'Code', action: () => insertSnippet('`', '`', 'code') },
                  { label: 'Block', action: () => insertSnippet('\n```bash\n', '\n```\n', 'npm run dev') },
                  { label: 'Note', action: () => insertSnippet('\n> **Note:** ', '\n', 'Helpful context') },
                  {
                    label: 'Table',
                    action: () =>
                      insertSnippet(
                        '\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n',
                        '',
                        ''
                      ),
                  },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.action}
                    className="rounded px-2 py-1 text-[11px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              <span className="tabular-nums text-[11px] text-[var(--subtle)]">
                {words} words · {readTime} min read · Ctrl+S to save
              </span>
            </div>

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              placeholder="Write Markdown documentation..."
              className="min-h-0 flex-1 resize-none bg-[var(--surface)] p-6 font-mono text-[13px] leading-relaxed text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none"
            />
          </div>
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            className={`min-h-0 overflow-y-auto bg-[var(--page)] p-6 sm:p-8 ${
              viewMode === 'preview' ? 'lg:col-span-2' : 'hidden lg:block'
            }`}
          >
            <div className="mx-auto max-w-3xl">
              <p className="mb-4 text-xs font-medium text-[var(--subtle)]">
                Live Preview
              </p>
              <MarkdownRenderer content={content} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
