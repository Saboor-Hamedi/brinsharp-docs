import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Columns2, Eye, History, PenLine, Save, Send, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { computeReadTime, computeWordCount, slugify } from '../lib/exporters';
import { MarkdownRenderer } from '../lib/markdown';
import { DocCategory, DocPost, DocStatus } from '../types/docs';
import { ConfirmDialog } from './ConfirmDialog';
import { EditorMetadataStrip } from './editor/EditorMetadataStrip';
import { EditorToolbar } from './editor/EditorToolbar';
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
  onNotify?: (message: string) => void;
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

export function PostEditorModal({
  open,
  post,
  categories,
  defaultAuthor,
  nextOrder,
  onSave,
  onPostRestored,
  onNotify,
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
  const [discardOpen, setDiscardOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftState, setDraftState] = useState<'idle' | 'saved'>('idle');
  const [recoverableDraft, setRecoverableDraft] = useState<DraftSnapshot | null>(null);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useFocusTrap(dialogRef, open && !discardOpen && !historyOpen, false);

  const draftKey = `lumina-editor-draft:${post?.id ?? 'new'}`;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDirty(false);
    setDraftState('idle');
    setHistoryOpen(false);
    setDiscardOpen(false);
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
        // ignore storage quota errors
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

  const requestClose = useCallback(() => {
    if (dirty && !saving) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  }, [dirty, saving, onClose]);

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
    onNotify?.('Restored local draft.');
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
      } else if (e.key === 'Escape' && !historyOpen && !discardOpen) {
        requestClose();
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

  const isPreviewOnMobile = viewMode === 'preview';

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-[var(--page)]"
      role="dialog"
      aria-modal="true"
      aria-label={post ? 'Edit documentation post' : 'Create documentation post'}
    >
      {/* Top Editor Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close editor"
            className="grid min-h-[40px] min-w-[40px] shrink-0 place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)] sm:min-h-0 sm:min-w-0 sm:p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="truncate font-display text-sm font-semibold text-[var(--text)]">
            {post ? post.title : 'New Post'}
          </span>
          <span className="hidden text-[11px] text-[var(--subtle)] xl:inline">
            {dirty
              ? draftState === 'saved'
                ? 'Draft autosaved locally'
                : 'Unsaved changes'
              : 'Up to date'}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {post && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Revision history"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--text)] sm:min-h-0 sm:min-w-0"
            >
              <History className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>
          )}

          <div className="hidden items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] p-1 lg:flex">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-50 sm:min-h-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {saving ? 'Saving…' : post?.status === 'published' ? 'Save' : 'Publish'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Write / Preview Switcher */}
      <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-[var(--line)] bg-[var(--surface)] px-3 py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setViewMode('write')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
            !isPreviewOnMobile
              ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
              : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
          }`}
        >
          <PenLine className="h-3.5 w-3.5" />
          <span>Write</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('preview')}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
            isPreviewOnMobile
              ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
              : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview</span>
        </button>
      </div>

      {/* Draft Recovery Banner */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 sm:px-6">
          <span>
            Recovered draft from{' '}
            {new Date(recoverableDraft.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="min-h-[34px] rounded-md bg-amber-500/20 px-2.5 py-1 font-semibold hover:bg-amber-500/30 sm:min-h-0"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={clearLocalDraft}
              className="min-h-[34px] rounded-md px-2 py-1 opacity-80 hover:opacity-100 sm:min-h-0"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Metadata Strip */}
      <EditorMetadataStrip
        title={title}
        slug={slug}
        slugTouched={slugTouched}
        excerpt={excerpt}
        categoryId={categoryId}
        status={status}
        order={order}
        featured={featured}
        tagsText={tagsText}
        revisionNote={revisionNote}
        categories={categories}
        error={error}
        onTitleChange={(val) => {
          setTitle(val);
          setDirty(true);
        }}
        onSlugChange={(val) => {
          setSlugTouched(true);
          setSlug(val);
          setDirty(true);
        }}
        onExcerptChange={(val) => {
          setExcerpt(val);
          setDirty(true);
        }}
        onCategoryChange={(val) => {
          setCategoryId(val);
          setDirty(true);
        }}
        onStatusChange={(val) => {
          setStatus(val);
          setDirty(true);
        }}
        onOrderChange={(val) => {
          setOrder(val);
          setDirty(true);
        }}
        onFeaturedChange={(val) => {
          setFeatured(val);
          setDirty(true);
        }}
        onTagsChange={(val) => {
          setTagsText(val);
          setDirty(true);
        }}
        onRevisionNoteChange={(val) => {
          setRevisionNote(val);
          setDirty(true);
        }}
      />

      {/* Main Editor / Preview Split */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {(viewMode === 'write' || viewMode === 'split') && (
          <div
            className={`flex min-h-0 flex-col border-[var(--line)] ${
              viewMode === 'write' ? 'lg:col-span-2' : 'lg:border-r'
            }`}
          >
            <EditorToolbar
              codeLang={codeLang}
              onCodeLangChange={setCodeLang}
              onInsert={insertSnippet}
            />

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
              className="min-h-0 flex-1 resize-none bg-[var(--surface)] p-4 font-mono text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--subtle)] focus:outline-none sm:p-6 sm:text-[13px]"
            />

            {/* Footer Stats Bar + Mobile Save Draft */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--surface)] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] font-mono text-[11px] text-[var(--subtle)] sm:px-4 sm:py-1.5">
              <span className="tabular-nums truncate">
                {words}w · {readTime}m read
                <span className="hidden sm:inline">
                  {' '}· {headingCount} headings · {content.length} chars
                </span>
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('draft')}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-3 font-sans text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--line-strong)] disabled:opacity-50 sm:hidden"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Draft</span>
              </button>
              <span className="tabular-nums hidden sm:inline">
                Ln {cursorPos.line}, Col {cursorPos.col} · Ctrl+S save · Ctrl+/ view
              </span>
            </div>
          </div>
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            className={`min-h-0 overflow-y-auto bg-[var(--page)] p-4 sm:p-8 ${
              viewMode === 'preview' ? 'lg:col-span-2' : 'hidden lg:block'
            }`}
          >
            <div className="mx-auto max-w-3xl pb-8">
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

      <ConfirmDialog
        open={discardOpen}
        title="Discard unsaved changes?"
        description="You have unsaved edits in this document. Leaving now will close the editor — your local recovery draft remains available until saved or discarded."
        confirmLabel="Discard & Close"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={() => {
          setDiscardOpen(false);
          setDirty(false);
          onClose();
        }}
        onCancel={() => setDiscardOpen(false)}
      />
    </div>
  );
}
