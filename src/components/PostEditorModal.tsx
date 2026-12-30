import { useEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Eye, History, PenLine, Save, Send, X } from 'lucide-react';
import { computeReadTime, computeWordCount, slugify } from '../lib/exporters';
import { MarkdownRenderer } from '../lib/markdown';
import { DocCategory, DocPost, DocStatus } from '../types/docs';
import { LuminaDropdown } from './LuminaDropdown';
import { ToggleSwitch } from './ToggleSwitch';
import { RevisionsDrawer } from './editor/RevisionsDrawer';

export type SavePostInput = Omit<DocPost, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
  revisionNote?: string;
};

interface PostEditorModalProps {
  open: boolean;
  post: DocPost | null;
  categories: DocCategory[];
  defaultAuthor: string;
  nextOrder: number;
  onSave: (input: SavePostInput) => Promise<boolean>;
  onPostRestored?: (post: DocPost) => void;
  onClose: () => void;
}

interface DraftSnapshot {
  title: string;
  slug: string;
  excerpt: string;
  categoryId: string;
  status: DocStatus;
  order: number;
  featured: boolean;
  tagsText: string;
  content: string;
  revisionNote: string;
  savedAt: string;
}

const CODE_LANGS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'rust', label: 'Rust' },
  { value: 'bash', label: 'Bash' },
  { value: 'json', label: 'JSON' },
  { value: 'css', label: 'CSS' },
  { value: 'html', label: 'HTML' },
  { value: 'md', label: 'Markdown' },
];

export function PostEditorModal({
  open,
  post,
  categories,
  defaultAuthor,
  nextOrder,
  onSave,
  onPostRestored,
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
  const [revisionNote, setRevisionNote] = useState('');
  const [codeLang, setCodeLang] = useState('bash');
  const [viewMode, setViewMode] = useState<'split' | 'write' | 'preview'>('split');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftState, setDraftState] = useState<'idle' | 'saved'>('idle');
  const [recoverableDraft, setRecoverableDraft] = useState<DraftSnapshot | null>(null);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const draftKey = `lumina-editor-draft:${post?.id ?? 'new'}`;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDirty(false);
    setDraftState('idle');
    setHistoryOpen(false);
    setRevisionNote('');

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
      setContent(
        '# New Documentation Article\n\nWrite a concise introduction explaining what this guide covers.\n\n## Overview\n\nAdd technical details, code snippets, or tables here.\n'
      );
    }

    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftSnapshot;
        if (parsed && typeof parsed.content === 'string' && parsed.content !== (post?.content ?? '')) {
          setRecoverableDraft(parsed);
        } else {
          setRecoverableDraft(null);
        }
      } else {
        setRecoverableDraft(null);
      }
    } catch {
      setRecoverableDraft(null);
    }
  }, [open, post, categories, nextOrder, draftKey]);

  // Autosave local recovery draft while dirty
  useEffect(() => {
    if (!open || !dirty) return;
    const timer = setTimeout(() => {
      try {
        const snap: DraftSnapshot = {
          title,
          slug,
          excerpt,
          categoryId,
          status,
          order,
          featured,
          tagsText,
          content,
          revisionNote,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(draftKey, JSON.stringify(snap));
        setDraftState('saved');
      } catch {
        // ignore quota errors
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [open, dirty, draftKey, title, slug, excerpt, categoryId, status, order, featured, tagsText, content, revisionNote]);

  const clearLocalDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setRecoverableDraft(null);
    setDraftState('idle');
  };

  const handleRestoreDraft = () => {
    if (!recoverableDraft) return;
    setTitle(recoverableDraft.title);
    setSlug(recoverableDraft.slug);
    setExcerpt(recoverableDraft.excerpt);
    setCategoryId(recoverableDraft.categoryId);
    setStatus(recoverableDraft.status);
    setOrder(recoverableDraft.order);
    setFeatured(recoverableDraft.featured);
    setTagsText(recoverableDraft.tagsText);
    setContent(recoverableDraft.content);
    setRevisionNote(recoverableDraft.revisionNote);
    setSlugTouched(true);
    setDirty(true);
    setRecoverableDraft(null);
  };

  const handleSave = async (overrideStatus?: DocStatus) => {
    if (saving) return;
    if (title.trim().length < 2) {
      setError('Title must be at least 2 characters.');
      return;
    }
    if (!content.trim()) {
      setError('Post content cannot be empty.');
      return;
    }
    setError(null);
    setSaving(true);
    const nextStatus = overrideStatus ?? status;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12);

    const ok = await onSave({
      id: post?.id,
      slug: slugify(slug.trim() || title.trim()),
      title: title.trim(),
      excerpt: excerpt.trim() || title.trim(),
      categoryId: categoryId || categories[0]?.id || 'getting-started',
      status: nextStatus,
      order: Number.isFinite(order) ? order : nextOrder,
      featured,
      tags,
      content,
      author: post?.author ?? defaultAuthor,
      revisionNote: revisionNote.trim() || undefined,
    });

    setSaving(false);
    if (ok) {
      setDirty(false);
      clearLocalDraft();
    }
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const updated = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(updated);
    setDirty(true);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (e.shiftKey) {
        if (content.slice(Math.max(0, start - 2), start) === '  ') {
          setContent(content.slice(0, start - 2) + content.slice(start));
          setDirty(true);
          setTimeout(() => el.setSelectionRange(start - 2, Math.max(start - 2, end - 2)), 0);
        }
      } else {
        setContent(content.slice(0, start) + '  ' + content.slice(end));
        setDirty(true);
        setTimeout(() => el.setSelectionRange(start + 2, start + 2), 0);
      }
      return;
    }

    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        insertSnippet('**', '**', 'bold');
      } else if (k === 'i') {
        e.preventDefault();
        insertSnippet('*', '*', 'italic');
      } else if (k === 'k') {
        e.preventDefault();
        insertSnippet('[', '](https://)', 'link text');
      } else if (k === '/') {
        e.preventDefault();
        setViewMode((m) => (m === 'write' ? 'split' : m === 'split' ? 'preview' : 'write'));
      }
    }
  };

  const updateCursor = (el: HTMLTextAreaElement) => {
    const upTo = el.value.slice(0, el.selectionStart);
    const lines = upTo.split('\n');
    setCursorPos({ line: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      } else if (e.key === 'Escape' && !historyOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  const headingCount = useMemo(
    () => (content.match(/^#{1,4}\s+/gm) ?? []).length,
    [content]
  );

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
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 sm:px-6">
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
          <span className="hidden text-[11px] text-[var(--subtle)] md:inline">
            {dirty
              ? draftState === 'saved'
                ? 'Draft autosaved locally'
                : 'Unsaved changes'
              : 'Up to date'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {post && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)]"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>
          )}

          <div className="hidden items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 md:flex">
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
            disabled={saving}
            onClick={() => void handleSave('draft')}
            className="hidden items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] disabled:opacity-50 sm:inline-flex"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(post?.status === 'published' ? undefined : 'published')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {saving ? 'Saving…' : post?.status === 'published' ? 'Save Changes' : 'Publish'}
            </span>
          </button>
        </div>
      </div>

      {/* Draft Recovery Banner */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 sm:px-6">
          <span>
            Recovered an unsaved local draft from{' '}
            {new Date(recoverableDraft.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="rounded-md bg-amber-500/20 px-2.5 py-1 font-semibold hover:bg-amber-500/30"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={clearLocalDraft}
              className="rounded-md px-2 py-1 opacity-80 hover:opacity-100"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Metadata Strip */}
      <div className="shrink-0 border-b border-[var(--line)] bg-[var(--gallery)] px-4 py-3 sm:px-6">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              placeholder="Article title"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Slug</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setDirty(true);
                setSlug(e.target.value);
              }}
              placeholder="url-slug"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Category</label>
            <LuminaDropdown
              ariaLabel="Post category"
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                setDirty(true);
              }}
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
            <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Status</label>
            <LuminaDropdown<DocStatus>
              ariaLabel="Post status"
              value={status}
              onChange={(val) => {
                setStatus(val);
                setDirty(true);
              }}
              fullWidth
              size="sm"
              searchable={false}
              options={[
                { value: 'published', label: 'Published', swatch: '#34d399', description: 'Visible to everyone' },
                { value: 'draft', label: 'Draft', swatch: '#fbbf24', description: 'Admin-only preview' },
                { value: 'archived', label: 'Archived', swatch: '#6a7276', description: 'Kept for reference' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 md:col-span-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">Order</label>
              <input
                type="number"
                value={order}
                onChange={(e) => {
                  setOrder(Number(e.target.value));
                  setDirty(true);
                }}
                className="tabular-nums w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
            <div className="flex flex-col justify-end pb-1">
              <ToggleSwitch
                checked={featured}
                label="Featured"
                onChange={(next) => {
                  setFeatured(next);
                  setDirty(true);
                }}
              />
            </div>
          </div>

          <div className="md:col-span-5">
            <input
              type="text"
              value={excerpt}
              onChange={(e) => {
                setExcerpt(e.target.value);
                setDirty(true);
              }}
              placeholder="Short summary shown in index and search results..."
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <input
              type="text"
              value={tagsText}
              onChange={(e) => {
                setTagsText(e.target.value);
                setDirty(true);
              }}
              placeholder="Tags (rust, tauri, docs)"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={revisionNote}
              onChange={(e) => {
                setRevisionNote(e.target.value);
                setDirty(true);
              }}
              placeholder="Optional change note (e.g. Updated install commands)"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="mx-auto mt-2 max-w-7xl text-xs font-medium text-rose-500 dark:text-rose-400">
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
            {/* Rich Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--soft)]/60 px-4 py-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: 'H2', action: () => insertSnippet('\n## ', '\n', 'Heading') },
                  { label: 'H3', action: () => insertSnippet('\n### ', '\n', 'Subheading') },
                  { label: 'Bold', action: () => insertSnippet('**', '**', 'bold text') },
                  { label: 'Italic', action: () => insertSnippet('*', '*', 'italic text') },
                  { label: 'Link', action: () => insertSnippet('[', '](https://)', 'link text') },
                  { label: 'Code', action: () => insertSnippet('`', '`', 'code') },
                  { label: 'Note', action: () => insertSnippet('\n> **Note:** ', '\n', 'Helpful context') },
                  { label: 'Tip', action: () => insertSnippet('\n> **Tip:** ', '\n', 'Pro tip') },
                  { label: 'Warn', action: () => insertSnippet('\n> **Warning:** ', '\n', 'Important caveat') },
                  { label: 'List', action: () => insertSnippet('\n- ', '\n', 'List item') },
                  { label: 'Task', action: () => insertSnippet('\n- [ ] ', '\n', 'Checklist item') },
                  {
                    label: 'Table',
                    action: () =>
                      insertSnippet('\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n', '', ''),
                  },
                  { label: 'HR', action: () => insertSnippet('\n---\n', '', '') },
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

                <div className="ml-1 flex items-center gap-1 border-l border-[var(--line)] pl-2">
                  <div className="w-28">
                    <LuminaDropdown
                      ariaLabel="Code block language"
                      value={codeLang}
                      onChange={setCodeLang}
                      size="sm"
                      fullWidth
                      searchable={false}
                      options={CODE_LANGS}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => insertSnippet(`\n\`\`\`${codeLang}\n`, '\n```\n', 'code')}
                    className="rounded px-2 py-1 text-[11px] font-medium text-[var(--signal)] transition-colors hover:bg-[var(--signal-soft)]"
                  >
                    + Block
                  </button>
                </div>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setDirty(true);
                updateCursor(e.currentTarget);
              }}
              onClick={(e) => updateCursor(e.currentTarget)}
              onKeyUp={(e) => updateCursor(e.currentTarget)}
              onKeyDown={handleTextareaKeyDown}
              spellCheck={false}
              placeholder="Write Markdown documentation..."
              className="min-h-0 flex-1 resize-none bg-[var(--surface)] p-6 font-mono text-[13px] leading-relaxed text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none"
            />

            {/* Footer Stats Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 font-mono text-[11px] text-[var(--subtle)]">
              <span className="tabular-nums">
                {words} words · {readTime} min read · {headingCount} headings · {content.length} chars
              </span>
              <span className="tabular-nums">
                Ln {cursorPos.line}, Col {cursorPos.col} · Ctrl+S save · Ctrl+/ view
              </span>
            </div>
          </div>
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            className={`min-h-0 overflow-y-auto bg-[var(--page)] p-6 sm:p-8 ${
              viewMode === 'preview' ? 'lg:col-span-2' : 'hidden lg:block'
            }`}
          >
            <div className="mx-auto max-w-3xl">
              <p className="mb-4 text-xs font-medium text-[var(--subtle)]">Live Preview</p>
              <MarkdownRenderer content={content} />
            </div>
          </div>
        )}
      </div>

      <RevisionsDrawer
        open={historyOpen}
        postId={post?.id ?? null}
        onClose={() => setHistoryOpen(false)}
        onRestored={(restored) => {
          setTitle(restored.title);
          setSlug(restored.slug);
          setExcerpt(restored.excerpt);
          setCategoryId(restored.categoryId);
          setTagsText(restored.tags.join(', '));
          setContent(restored.content);
          setDirty(false);
          clearLocalDraft();
          setHistoryOpen(false);
          onPostRestored?.(restored);
        }}
      />
    </div>
  );
}
