import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Columns2,
  Eye,
  FileCode2,
  Heading2,
  Heading3,
  History,
  Italic,
  Link2,
  List,
  PenLine,
  Quote,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Strikethrough,
  Table2,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { docsClient } from '../lib/docsApi';
import { computeReadTime, computeWordCount, slugify } from '../lib/exporters';
import { MarkdownRenderer } from '../lib/markdown';
import { DocCategory, DocPost, DocRevision, DocStatus } from '../types/docs';
import { ConfirmDialog } from './ConfirmDialog';
import { LuminaDropdown } from './LuminaDropdown';
import { ToggleSwitch } from './ToggleSwitch';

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
  onCreateCategory?: (name: string) => Promise<DocCategory | null>;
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

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  code: boolean;
  strike: boolean;
}

/**
 * Checks whether a selection range is wrapped in a specific inline marker
 * (correctly distinguishing single `*` italic from double `**` bold).
 */
function findInlineWrap(
  text: string,
  start: number,
  end: number,
  marker: '**' | '*' | '`' | '~~'
): { outerStart: number; outerEnd: number; mode: 'outer' | 'inner' } | null {
  const mLen = marker.length;
  const selected = text.slice(start, end);

  if (marker === '*') {
    // Check outer single `*` (not part of `**`)
    const before1 = text.slice(Math.max(0, start - 1), start);
    const before2 = text.slice(Math.max(0, start - 2), start);
    const before3 = text.slice(Math.max(0, start - 3), start);
    const after1 = text.slice(end, end + 1);
    const after2 = text.slice(end, end + 2);
    const after3 = text.slice(end, end + 3);

    const hasOuterTriple = before3 === '***' && after3 === '***';
    const hasOuterSingle =
      before1 === '*' && after1 === '*' && !(before2 === '**' && after2 === '**');
    if (hasOuterSingle || hasOuterTriple) {
      return { outerStart: start - 1, outerEnd: end + 1, mode: 'outer' };
    }

    // Check inner single `*` (not `**...**`)
    if (
      selected.length >= 2 &&
      selected.startsWith('*') &&
      selected.endsWith('*') &&
      (!selected.startsWith('**') || selected.startsWith('***')) &&
      (!selected.endsWith('**') || selected.endsWith('***'))
    ) {
      return { outerStart: start, outerEnd: end, mode: 'inner' };
    }
    return null;
  }

  // Multi-char or non-ambiguous markers (`**`, `` ` ``, `~~`)
  const before = text.slice(Math.max(0, start - mLen), start);
  const after = text.slice(end, end + mLen);
  if (before === marker && after === marker) {
    return { outerStart: start - mLen, outerEnd: end + mLen, mode: 'outer' };
  }

  if (
    selected.length >= mLen * 2 &&
    selected.startsWith(marker) &&
    selected.endsWith(marker)
  ) {
    return { outerStart: start, outerEnd: end, mode: 'inner' };
  }

  return null;
}

function detectActiveFormats(text: string, start: number, end: number): ActiveFormats {
  return {
    bold: Boolean(findInlineWrap(text, start, end, '**')),
    italic: Boolean(findInlineWrap(text, start, end, '*')),
    code: Boolean(findInlineWrap(text, start, end, '`')),
    strike: Boolean(findInlineWrap(text, start, end, '~~')),
  };
}

function formatRevTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function PostEditorModal({
  open,
  post,
  categories,
  defaultAuthor,
  nextOrder,
  onSave,
  onCreateCategory,
  onPostRestored,
  onNotify,
  onClose,
}: PostEditorModalProps) {
  const isEditing = Boolean(post);

  // Unified form state (identical for create & update)
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<DocStatus>('published');
  const [order, setOrder] = useState(1);
  const [featured, setFeatured] = useState(false);
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  // UI state
  const [viewMode, setViewMode] = useState<'write' | 'split' | 'preview'>('split');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [recoverableDraft, setRecoverableDraft] = useState<DraftSnapshot | null>(null);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    bold: false,
    italic: false,
    code: false,
    strike: false,
  });

  // Revisions drawer state
  const [revisions, setRevisions] = useState<DocRevision[]>([]);
  const [selectedRevId, setSelectedRevId] = useState<string | null>(null);
  const [loadingRevs, setLoadingRevs] = useState(false);
  const [restoringRev, setRestoringRev] = useState(false);
  const [revError, setRevError] = useState('');

  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const draftKey = `brinsharp-editor-draft:${post?.id ?? 'new'}`;

  useFocusTrap(dialogRef, open && !discardOpen && !historyOpen, false);

  // Initialize form for create or edit
  useEffect(() => {
    if (!open) return;
    setError(null);
    setDirty(false);
    setSettingsOpen(false);
    setHistoryOpen(false);
    setDiscardOpen(false);
    setRevisionNote('');
    setRevisions([]);
    setSelectedRevId(null);
    setRevError('');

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
      setStatus('published');
      setOrder(nextOrder);
      setFeatured(false);
      setTagsText('');
      setContent('');
    }

    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftSnapshot;
        const baseline = post?.content ?? '';
        if (parsed && typeof parsed.content === 'string' && parsed.content !== baseline && parsed.content.trim()) {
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

  // Silent local autosave while dirty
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
      } catch {
        // ignore quota errors
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [open, dirty, draftKey, title, slug, excerpt, categoryId, status, order, featured, tagsText, content, revisionNote]);

  // Load revision history when drawer opens
  const loadRevisions = useCallback(async (postId: string) => {
    setLoadingRevs(true);
    setRevError('');
    const res = await docsClient.listRevisions(postId);
    if (!res.ok || !res.data) {
      setRevError(res.error ?? 'Unable to load history.');
      setRevisions([]);
    } else {
      setRevisions(res.data.revisions);
      setSelectedRevId(res.data.revisions[0]?.id ?? null);
    }
    setLoadingRevs(false);
  }, []);

  useEffect(() => {
    if (historyOpen && post?.id) {
      void loadRevisions(post.id);
    }
  }, [historyOpen, post?.id, loadRevisions]);

  const clearLocalDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setRecoverableDraft(null);
  }, [draftKey]);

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
    onNotify?.('Draft restored.');
  };

  const handleRestoreRevision = async () => {
    if (!post?.id || !selectedRevId) return;
    setRestoringRev(true);
    setRevError('');
    const res = await docsClient.restoreRevision(post.id, selectedRevId);
    setRestoringRev(false);
    if (!res.ok || !res.data?.post) {
      setRevError(res.error ?? 'Failed to restore snapshot.');
      return;
    }
    const restored = res.data.post;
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
  };

  const handleSave = useCallback(async () => {
    if (saving) return;
    if (title.trim().length < 2) {
      setError('Please enter a title (at least 2 characters).');
      return;
    }
    if (!content.trim()) {
      setError('Post content cannot be empty.');
      return;
    }
    setError(null);
    setSaving(true);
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
      status,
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
  }, [
    saving,
    title,
    content,
    tagsText,
    onSave,
    post,
    slug,
    excerpt,
    categoryId,
    categories,
    status,
    order,
    nextOrder,
    featured,
    defaultAuthor,
    revisionNote,
    clearLocalDraft,
  ]);

  const syncFormatState = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    setActiveFormats(detectActiveFormats(el.value, el.selectionStart, el.selectionEnd));
  }, []);

  /**
   * Applies a text edit to the textarea while strictly preserving
   * scrollTop, focus, and the requested selection range (zero jumping!).
   */
  const applyEdit = useCallback(
    (nextText: string, selStart: number, selEnd: number) => {
      const el = textareaRef.current;
      const prevScrollTop = el?.scrollTop ?? 0;

      setContent(nextText);
      setDirty(true);

      requestAnimationFrame(() => {
        const target = textareaRef.current;
        if (!target) return;
        target.focus({ preventScroll: true });
        target.setSelectionRange(selStart, selEnd);
        target.scrollTop = prevScrollTop;
        setActiveFormats(detectActiveFormats(nextText, selStart, selEnd));
      });
    },
    []
  );

  /**
   * Real toggling inline formatter for Bold (`**`), Italic (`*`), Code (`` ` ``), Strike (`~~`).
   * Toggles OFF when selection/cursor is already wrapped; toggles ON otherwise.
   */
  const toggleInline = useCallback(
    (marker: '**' | '*' | '`' | '~~', placeholder: string) => {
      const el = textareaRef.current;
      if (!el) return;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const text = el.value;
      const mLen = marker.length;

      const wrap = findInlineWrap(text, start, end, marker);
      if (wrap) {
        if (wrap.mode === 'outer') {
          const next =
            text.slice(0, wrap.outerStart) +
            text.slice(start, end) +
            text.slice(wrap.outerEnd);
          applyEdit(next, wrap.outerStart, wrap.outerStart + (end - start));
        } else {
          const inner = text.slice(start + mLen, end - mLen);
          const next = text.slice(0, start) + inner + text.slice(end);
          applyEdit(next, start, start + inner.length);
        }
        return;
      }

      const selected = text.slice(start, end);
      const body = selected || placeholder;
      const next = text.slice(0, start) + marker + body + marker + text.slice(end);
      applyEdit(next, start + mLen, start + mLen + body.length);
    },
    [applyEdit]
  );

  /**
   * Toggles a Markdown line prefix (`## `, `### `, `> `, `- `, `- [ ] `) on the active line(s).
   * Never inserts random blank newlines or jumps the viewport.
   */
  const toggleLinePrefix = useCallback(
    (prefix: string) => {
      const el = textareaRef.current;
      if (!el) return;
      const text = el.value;
      const start = el.selectionStart;
      const end = el.selectionEnd;

      const lineStart = text.lastIndexOf('\n', start - 1) + 1;
      const lineEndIdx = text.indexOf('\n', end);
      const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
      const block = text.slice(lineStart, lineEnd);
      const lines = block.split('\n');

      const allHave = lines.every((l) => l.startsWith(prefix));
      const updatedLines = allHave
        ? lines.map((l) => l.slice(prefix.length))
        : lines.map((l) => {
            if (prefix.startsWith('#')) {
              return prefix + l.replace(/^#{1,6}\s+/, '');
            }
            return prefix + l;
          });

      const replaced = updatedLines.join('\n');
      const next = text.slice(0, lineStart) + replaced + text.slice(lineEnd);
      const delta = replaced.length - block.length;
      const nextStart = allHave
        ? Math.max(lineStart, start - prefix.length)
        : start + (updatedLines[0].length - lines[0].length);
      const nextEnd = Math.max(nextStart, end + delta);

      applyEdit(next, nextStart, nextEnd);
    },
    [applyEdit]
  );

  const insertBlock = useCallback(
    (before: string, after = '', placeholder = '') => {
      const el = textareaRef.current;
      if (!el) return;
      const text = el.value;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const body = text.slice(start, end) || placeholder;
      const next = text.slice(0, start) + before + body + after + text.slice(end);
      applyEdit(next, start + before.length, start + before.length + body.length);
    },
    [applyEdit]
  );

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const text = el.value;
      if (e.shiftKey) {
        if (text.slice(Math.max(0, start - 2), start) === '  ') {
          applyEdit(
            text.slice(0, start - 2) + text.slice(start),
            start - 2,
            Math.max(start - 2, end - 2)
          );
        }
      } else {
        applyEdit(text.slice(0, start) + '  ' + text.slice(end), start + 2, start + 2);
      }
      return;
    }

    if (e.ctrlKey || e.metaKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        toggleInline('**', 'bold');
      } else if (k === 'i') {
        e.preventDefault();
        toggleInline('*', 'italic');
      } else if (k === 'e') {
        e.preventDefault();
        toggleInline('`', 'code');
      } else if (k === 'k') {
        e.preventDefault();
        insertBlock('[', '](https://)', 'link text');
      }
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      } else if (e.key === 'Escape' && !historyOpen && !discardOpen && !settingsOpen) {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleSave, historyOpen, discardOpen, settingsOpen, requestClose]);

  const words = useMemo(() => computeWordCount(content), [content]);
  const readTime = useMemo(() => computeReadTime(content), [content]);

  if (!open) return null;

  const isPreviewOnMobile = viewMode === 'preview';
  const selectedRev = revisions.find((r) => r.id === selectedRevId) ?? revisions[0] ?? null;
  const activeCatName = categories.find((c) => c.id === categoryId)?.name ?? 'General';

  const toolbarBtnClass = (active = false) =>
    `inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
      active
        ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
        : 'text-[var(--muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
    }`;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-[var(--page)]"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit post' : 'New post'}
    >
      {/* Minimal, Calm Top Bar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close editor"
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
          <span className="truncate text-[13px] font-semibold text-[var(--text)]">
            {isEditing ? 'Edit Post' : 'New Post'}
          </span>
          {dirty && (
            <span
              title="Unsaved changes"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
            />
          )}
        </div>

        {/* Desktop View Mode Toggle */}
        <div className="hidden items-center gap-0.5 rounded-lg bg-[var(--soft)] p-0.5 lg:flex">
          {(
            [
              { id: 'write', label: 'Write', icon: PenLine },
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'preview', label: 'Preview', icon: Eye },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === id
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Right Actions: Details, History (edit only), Single Save Button */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-label="Post details"
            aria-expanded={settingsOpen}
            title="Post details (slug, category, status, tags)"
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              settingsOpen
                ? 'border-[var(--signal)]/50 bg-[var(--signal-soft)] text-[var(--signal)]'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Details</span>
          </button>

          {isEditing && (
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Revision history"
              title="Revision history"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              <History className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--signal)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {saving ? 'Saving…' : isEditing ? 'Save' : status === 'draft' ? 'Save Draft' : 'Publish'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Write / Preview Toggle */}
      <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setViewMode('write')}
          className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium ${
            !isPreviewOnMobile
              ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
              : 'text-[var(--muted)]'
          }`}
        >
          <PenLine className="h-3.5 w-3.5" />
          <span>Write</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('preview')}
          className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium ${
            isPreviewOnMobile
              ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
              : 'text-[var(--muted)]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview</span>
        </button>
      </div>

      {/* Collapsible Post Details Drawer */}
      {settingsOpen && (
        <div className="shrink-0 border-b border-[var(--line)] bg-[var(--gallery)] px-4 py-3.5 sm:px-6">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                Slug
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                  setDirty(true);
                }}
                placeholder="url-slug"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-[11px] font-medium text-[var(--subtle)]">
                  Section / Category
                </label>
                {onCreateCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCat((v) => !v);
                      setNewCatName('');
                    }}
                    className="cursor-pointer text-[10.5px] font-semibold text-[var(--signal)] hover:underline"
                  >
                    {addingCat ? 'Cancel' : '+ New'}
                  </button>
                )}
              </div>
              {addingCat && onCreateCategory ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const trimmed = newCatName.trim();
                        if (!trimmed || creatingCat) return;
                        setCreatingCat(true);
                        void onCreateCategory(trimmed)
                          .then((created) => {
                            if (created) {
                              setCategoryId(created.id);
                              setDirty(true);
                              setAddingCat(false);
                              setNewCatName('');
                            }
                          })
                          .finally(() => setCreatingCat(false));
                      }
                    }}
                    placeholder="New section name..."
                    autoFocus
                    className="h-8 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!newCatName.trim() || creatingCat}
                    onClick={() => {
                      const trimmed = newCatName.trim();
                      if (!trimmed || creatingCat) return;
                      setCreatingCat(true);
                      void onCreateCategory(trimmed)
                        .then((created) => {
                          if (created) {
                            setCategoryId(created.id);
                            setDirty(true);
                            setAddingCat(false);
                            setNewCatName('');
                          }
                        })
                        .finally(() => setCreatingCat(false));
                    }}
                    className="h-8 shrink-0 cursor-pointer rounded-lg bg-[var(--signal)] px-2.5 text-[11px] font-semibold text-white hover:bg-[var(--signal-hot)] disabled:opacity-50"
                  >
                    {creatingCat ? '…' : 'Add'}
                  </button>
                </div>
              ) : (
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
                  }))}
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                Status
              </label>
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
                  { value: 'published', label: 'Published', swatch: '#34d399' },
                  { value: 'draft', label: 'Draft', swatch: '#fbbf24' },
                  { value: 'archived', label: 'Archived', swatch: '#6a7276' },
                ]}
              />
            </div>

            <div className="flex items-end gap-3">
              <div className="w-20">
                <label className="mb-1 block text-[11px] font-medium text-[var(--subtle)]">
                  Order
                </label>
                <input
                  type="number"
                  value={order}
                  onChange={(e) => {
                    setOrder(Number(e.target.value));
                    setDirty(true);
                  }}
                  className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs tabular-nums text-[var(--text)] focus:border-[var(--signal)] focus:outline-none"
                />
              </div>
              <div className="pb-1">
                <ToggleSwitch
                  checked={featured}
                  label="Featured"
                  onChange={(val) => {
                    setFeatured(val);
                    setDirty(true);
                  }}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <input
                type="text"
                value={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.value);
                  setDirty(true);
                }}
                placeholder="Short summary for search & cards..."
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>

            <div>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => {
                  setTagsText(e.target.value);
                  setDirty(true);
                }}
                placeholder="Tags (comma separated)"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>

            <div>
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => {
                  setRevisionNote(e.target.value);
                  setDirty(true);
                }}
                placeholder="Change note (optional)"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Subtle Error Line */}
      {error && (
        <div className="shrink-0 border-b border-rose-500/25 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-500 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Quiet Local Draft Recovery Prompt */}
      {recoverableDraft && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--soft)]/60 px-4 py-1.5 text-xs text-[var(--muted)]">
          <span className="truncate">
            Unsaved draft found from{' '}
            {new Date(recoverableDraft.savedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="cursor-pointer font-semibold text-[var(--signal)] hover:underline"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={clearLocalDraft}
              aria-label="Dismiss draft"
              className="cursor-pointer rounded p-0.5 text-[var(--subtle)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Writing / Preview Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        {(viewMode === 'write' || viewMode === 'split') && (
          <div
            className={`flex min-h-0 flex-col bg-[var(--surface)] ${
              viewMode === 'write' ? 'lg:col-span-2' : 'lg:border-r lg:border-[var(--line)]'
            }`}
          >
            {/* Clean Formatting Toolbar (onMouseDown preventDefault stops blur & scroll jump!) */}
            <div className="no-scrollbar flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 sm:px-4">
              <button
                type="button"
                title="Bold (Ctrl+B)"
                aria-label="Bold"
                aria-pressed={activeFormats.bold}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleInline('**', 'bold')}
                className={toolbarBtnClass(activeFormats.bold)}
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Italic (Ctrl+I)"
                aria-label="Italic"
                aria-pressed={activeFormats.italic}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleInline('*', 'italic')}
                className={toolbarBtnClass(activeFormats.italic)}
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Strikethrough"
                aria-label="Strikethrough"
                aria-pressed={activeFormats.strike}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleInline('~~', 'text')}
                className={toolbarBtnClass(activeFormats.strike)}
              >
                <Strikethrough className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Inline code (Ctrl+E)"
                aria-label="Inline code"
                aria-pressed={activeFormats.code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleInline('`', 'code')}
                className={toolbarBtnClass(activeFormats.code)}
              >
                <Code className="h-3.5 w-3.5" />
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-[var(--line)]" />

              <button
                type="button"
                title="Heading 2"
                aria-label="Heading 2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleLinePrefix('## ')}
                className={toolbarBtnClass()}
              >
                <Heading2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Heading 3"
                aria-label="Heading 3"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleLinePrefix('### ')}
                className={toolbarBtnClass()}
              >
                <Heading3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Quote"
                aria-label="Quote"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleLinePrefix('> ')}
                className={toolbarBtnClass()}
              >
                <Quote className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Bullet list"
                aria-label="Bullet list"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleLinePrefix('- ')}
                className={toolbarBtnClass()}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Checklist"
                aria-label="Checklist"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleLinePrefix('- [ ] ')}
                className={toolbarBtnClass()}
              >
                <CheckSquare className="h-3.5 w-3.5" />
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-[var(--line)]" />

              <button
                type="button"
                title="Insert link (Ctrl+K)"
                aria-label="Insert link"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertBlock('[', '](https://)', 'link text')}
                className={toolbarBtnClass()}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Code block"
                aria-label="Code block"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertBlock('```ts\n', '\n```\n', '// code')}
                className={toolbarBtnClass()}
              >
                <FileCode2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Insert table"
                aria-label="Insert table"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  insertBlock('| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n')
                }
                className={toolbarBtnClass()}
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Clean Inline Title */}
            <div className="shrink-0 border-b border-[var(--line)]/60 px-4 py-3 sm:px-6">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugTouched) setSlug(slugify(val));
                  setDirty(true);
                }}
                placeholder="Post title..."
                className="w-full bg-transparent font-display text-xl font-bold tracking-tight text-[var(--text)] placeholder:text-[var(--subtle)]/70 focus:outline-none sm:text-2xl"
              />
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                className="mt-1 cursor-pointer text-[11px] text-[var(--subtle)] transition-colors hover:text-[var(--signal)]"
              >
                {activeCatName} · {status}
                {featured ? ' · featured' : ''}
              </button>
            </div>

            {/* Main Markdown Textarea */}
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setDirty(true);
                syncFormatState(e.currentTarget);
              }}
              onSelect={(e) => syncFormatState(e.currentTarget)}
              onClick={(e) => syncFormatState(e.currentTarget)}
              onKeyUp={(e) => syncFormatState(e.currentTarget)}
              onKeyDown={handleTextareaKeyDown}
              spellCheck={false}
              placeholder="Start writing in Markdown..."
              className="min-h-0 flex-1 resize-none bg-transparent px-4 py-4 font-mono text-[14px] leading-7 text-[var(--text)] placeholder:text-[var(--subtle)]/70 focus:outline-none sm:px-6 sm:text-[13.5px]"
            />

            {/* Minimal Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-[var(--line)] px-4 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] font-mono text-[11px] text-[var(--subtle)] sm:px-6">
              <span className="tabular-nums">
                {words} words · {readTime}m read
              </span>
              <span className="hidden sm:inline">Ctrl+B · Ctrl+I · Ctrl+S save</span>
            </div>
          </div>
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            className={`min-h-0 overflow-y-auto bg-[var(--page)] px-4 py-6 sm:px-8 sm:py-8 ${
              viewMode === 'preview' ? 'lg:col-span-2' : 'hidden lg:block'
            }`}
          >
            <article className="mx-auto max-w-3xl pb-10">
              {title.trim() && (
                <h1 className="mb-6 font-display text-3xl font-bold tracking-tight text-[var(--text)]">
                  {title}
                </h1>
              )}
              {content.trim() ? (
                <MarkdownRenderer content={content} />
              ) : (
                <p className="text-sm text-[var(--subtle)]">Live preview will appear here…</p>
              )}
            </article>
          </div>
        )}
      </div>

      {/* Inline Revision History Drawer (only when editing) */}
      {historyOpen && post && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={() => setHistoryOpen(false)}
        >
          <aside
            className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[var(--line)] bg-[var(--page)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
            aria-label="Revision history"
          >
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                <History className="h-4 w-4 text-[var(--signal)]" />
                <span>History</span>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {revError && (
                <div className="mb-3 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
                  {revError}
                </div>
              )}
              {loadingRevs ? (
                <p className="py-10 text-center text-xs text-[var(--muted)]">Loading…</p>
              ) : revisions.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--muted)]">
                  No snapshots saved yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {revisions.map((rev) => {
                    const active = selectedRev?.id === rev.id;
                    return (
                      <button
                        key={rev.id}
                        type="button"
                        onClick={() => setSelectedRevId(rev.id)}
                        className={`w-full cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-[var(--signal)]/50 bg-[var(--signal-soft)]'
                            : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--text)]">
                            {rev.note}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[var(--subtle)]">
                            {rev.wordCount}w
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[var(--muted)]">
                          {rev.author} · {formatRevTime(rev.savedAt)}
                        </p>
                      </button>
                    );
                  })}

                  {selectedRev && (
                    <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 font-mono text-[11px] leading-relaxed text-[var(--muted)]">
                      {selectedRev.content.slice(0, 1400)}
                      {selectedRev.content.length > 1400 ? '\n…' : ''}
                    </pre>
                  )}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-end border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={!selectedRev || restoringRev}
                onClick={() => void handleRestoreRevision()}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--signal)] px-4 text-xs font-semibold text-white hover:bg-[var(--signal-hot)] disabled:opacity-50 sm:w-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{restoringRev ? 'Restoring…' : 'Restore Snapshot'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={discardOpen}
        title="Discard unsaved changes?"
        description="You have unsaved edits. Closing now will keep a local draft so you can restore it later."
        confirmLabel="Discard"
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
