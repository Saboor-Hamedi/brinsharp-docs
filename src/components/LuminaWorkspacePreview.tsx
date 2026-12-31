import React, { useEffect, useMemo, useState } from 'react';
import { Palette, Terminal as TerminalIcon } from 'lucide-react';
import {
  CanvasNode,
  INITIAL_CANVAS_NODES,
  INITIAL_NOTES,
  LUMINA_LOCALES,
  LUMINA_THEMES,
  SimNote,
  UI_COPY,
} from '../data/luminaPreviewData';
import {
  AppBackdropConfig,
  DEFAULT_APP_BACKDROP,
  NoteCoverConfig,
  resolveWallpaperSrc,
} from '../data/luminaWallpapers';
import { useCopyFeedback } from '../hooks/useCopyFeedback';
import { DropdownPalette, LuminaDropdown } from './LuminaDropdown';
import { PreviewBackdropPopover } from './preview/PreviewBackdropPopover';
import { PreviewInspector } from './preview/PreviewInspector';
import { PreviewSidebar } from './preview/PreviewSidebar';
import { PreviewSurfaces } from './preview/PreviewSurfaces';
import { PreviewTitleBar } from './preview/PreviewTitleBar';

const STORAGE_BACKDROP_KEY = 'lumina-preview-backdrop';
const STORAGE_COVERS_KEY = 'lumina-preview-covers';

const DEFAULT_NOTE_COVERS: Record<string, NoteCoverConfig | null> = {
  'reactor-graph': { presetId: 'sonoma-horizon', positionY: 50 },
  'database-layer': { presetId: 'alpine-night', positionY: 50 },
  'edge-function': { presetId: 'glacier-glass', positionY: 50 },
  'config-secrets': { presetId: 'amber-glass', positionY: 50 },
};

interface LuminaWorkspacePreviewProps {
  latestTag: string;
  backdropPresetId?: string;
  backdropSyncKey?: number;
  onBackdropPresetChange?: (presetId: string) => void;
}

export function LuminaWorkspacePreview({
  latestTag,
  backdropPresetId,
  backdropSyncKey,
  onBackdropPresetChange,
}: LuminaWorkspacePreviewProps) {
  const [themeId, setThemeId] = useState('paddy_emerald');
  const [accentOverride, setAccentOverride] = useState('');
  const [modernUi, setModernUi] = useState(true);
  const [workspaceId, setWorkspaceId] = useState('nuclear');
  const [localeCode, setLocaleCode] = useState('en');
  const [zenMode, setZenMode] = useState(false);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [explorerTab, setExplorerTab] = useState<'notes' | 'starred'>('notes');
  const [inspectorTab, setInspectorTab] = useState<'details' | 'outline' | 'backlinks' | 'ai'>('details');
  const [activeSurface, setActiveSurface] = useState<'editor' | 'canvas' | 'graph'>('editor');
  const [showLocalGraphModal, setShowLocalGraphModal] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [editingRaw, setEditingRaw] = useState(false);

  const [backdrop, setBackdrop] = useState<AppBackdropConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BACKDROP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppBackdropConfig> | null;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return {
            enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_APP_BACKDROP.enabled,
            presetId: typeof parsed.presetId === 'string' && parsed.presetId ? parsed.presetId : DEFAULT_APP_BACKDROP.presetId,
            customImage: typeof parsed.customImage === 'string' ? parsed.customImage : null,
            padding: Number.isFinite(parsed.padding) ? Math.max(0, Math.min(36, Number(parsed.padding))) : DEFAULT_APP_BACKDROP.padding,
            borderRadius: Number.isFinite(parsed.borderRadius) ? Math.max(0, Math.min(24, Number(parsed.borderRadius))) : DEFAULT_APP_BACKDROP.borderRadius,
            blur: Number.isFinite(parsed.blur) ? Math.max(0, Math.min(24, Number(parsed.blur))) : DEFAULT_APP_BACKDROP.blur,
            dim: Number.isFinite(parsed.dim) ? Math.max(0, Math.min(65, Number(parsed.dim))) : DEFAULT_APP_BACKDROP.dim,
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_APP_BACKDROP;
  });

  const [noteCovers, setNoteCovers] = useState<Record<string, NoteCoverConfig | null>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_COVERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return { ...DEFAULT_NOTE_COVERS, ...(parsed as Record<string, NoteCoverConfig | null>) };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_NOTE_COVERS;
  });

  useEffect(() => {
    if (!backdropPresetId) return;
    setBackdrop((prev) => ({
      ...prev,
      enabled: true,
      presetId: backdropPresetId,
      customImage: null,
    }));
  }, [backdropPresetId, backdropSyncKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BACKDROP_KEY, JSON.stringify(backdrop));
    } catch {
      // ignore quota errors
    }
  }, [backdrop]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COVERS_KEY, JSON.stringify(noteCovers));
    } catch {
      // ignore quota errors
    }
  }, [noteCovers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '.') {
        e.preventDefault();
        setZenMode((z) => !z);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    'best-structure': true,
    nuclear: true,
  });

  const [notes, setNotes] = useState<SimNote[]>(INITIAL_NOTES);
  const [activeNoteId, setActiveNoteId] = useState('reactor-graph');
  const [openTabs, setOpenTabs] = useState<string[]>([
    'config-secrets',
    'edge-function',
    'reactor-graph',
  ]);
  const [searchQuery, setSearchQuery] = useState('');
  const { copiedKey: copiedId, copyText } = useCopyFeedback(1400);
  const [canvasNodes, setCanvasNodes] = useState<CanvasNode[]>(INITIAL_CANVAS_NODES);

  const [aiMode, setAiMode] = useState<'Plan' | 'Execute' | 'Research'>('Execute');
  const [diffState, setDiffState] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { id: '1', role: 'user' as const, text: 'Link FuelRod to Uranium triple.' },
    { id: '2', role: 'ai' as const, text: 'Prepared an inline diff targeting Building Reactor Graph Python.' },
  ]);

  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<string[]>([
    `Brinsharp ConPTY/PTY · ${latestTag} · type "help"`,
    '$ git branch --show-current',
    'lumina-language',
  ]);

  const baseTheme = LUMINA_THEMES.find((t) => t.id === themeId) ?? LUMINA_THEMES[0];
  const accent = accentOverride || baseTheme.textAccent;
  const activeLocale = LUMINA_LOCALES.find((l) => l.code === localeCode) ?? LUMINA_LOCALES[1];
  const copy = UI_COPY[localeCode] ?? UI_COPY.en;
  const isRtl = activeLocale.dir === 'rtl';

  const th = useMemo(
    () => ({
      ...baseTheme,
      textAccent: accent,
      bgActive: accentOverride ? `${accentOverride}26` : baseTheme.bgActive,
    }),
    [baseTheme, accent, accentOverride]
  );

  const dropdownPalette: DropdownPalette = useMemo(
    () => ({
      surface: th.bgPanel,
      border: th.borderDim,
      borderStrong: th.borderSubtle,
      hover: th.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)',
      text: th.textMain,
      muted: th.textMuted,
      faint: th.textFaint,
      accent: th.textAccent,
      accentSoft: th.bgActive,
      inputBg: th.bgEditor,
    }),
    [th]
  );

  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0];
  const wordCount = useMemo(
    () => activeNote.rawBody.trim().split(/\s+/).filter(Boolean).length,
    [activeNote.rawBody]
  );
  const charCount = activeNote.rawBody.length;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));
  const islandBorder = modernUi ? 'rounded-[10px] border' : 'border-r';

  const openNote = (id: string) => {
    setActiveNoteId(id);
    setActiveSurface('editor');
    setOpenTabs((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const closeTab = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const next = openTabs.filter((t) => t !== id);
    if (!next.length) return;
    setOpenTabs(next);
    if (activeNoteId === id) setActiveNoteId(next[next.length - 1]);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    setChatMessages((prev) => [
      ...prev.slice(-4),
      { id: `u-${Date.now()}`, role: 'user', text },
      {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        text: `[${aiMode}] Prepared diff for "${text}" — Approve or Reject below.`,
      },
    ]);
  };

  const handleRunCmd = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = termInput.trim();
    if (!cmd) return;
    setTermInput('');
    if (cmd === 'clear') {
      setTermHistory([]);
      return;
    }
    let out = [`brinsharp: command "${cmd}" (try "help")`];
    if (cmd === 'help') out = ['Commands: help, ls, git status, brinsharp --version, clear'];
    else if (cmd === 'ls') out = ['Best Structure/  Nuclear Knowledge Graph/  brinsharp.canvas'];
    else if (cmd === 'git status') out = ['On branch main · clean'];
    else if (cmd === 'brinsharp --version' || cmd === 'lumina --version') out = [`brinsharp ${latestTag} (tauri 2.0 · 28 locales)`];
    setTermHistory((prev) => [...prev.slice(-8), `$ ${cmd}`, ...out]);
  };

  const handleNoteOption = (action: string) => {
    if (action === 'edit') setEditingRaw((r) => !r);
    else if (action === 'graph') setShowLocalGraphModal((s) => !s);
    else if (action === 'canvas') setActiveSurface('canvas');
    else if (action === 'terminal') setTerminalOpen((o) => !o);
    else if (action === 'pin') {
      setNotes((prev) =>
        prev.map((n) => (n.id === activeNote.id ? { ...n, isPinned: !n.isPinned } : n))
      );
    }
  };

  return (
    <div className="space-y-3">
      {/* External Controls (all 4 controls exact same h-8 height) */}
      <div className="flex items-center justify-between gap-3">
        <div className="no-scrollbar flex w-full items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:gap-2 sm:overflow-visible sm:pb-0">
          <div className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setModernUi(true)}
              className={`inline-flex h-full cursor-pointer items-center whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors ${
                modernUi
                  ? 'bg-[var(--text)] text-[var(--page)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Islands
            </button>
            <button
              type="button"
              onClick={() => setModernUi(false)}
              className={`inline-flex h-full cursor-pointer items-center whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors ${
                !modernUi
                  ? 'bg-[var(--text)] text-[var(--page)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Classic
            </button>
          </div>

          <div className="shrink-0">
            <LuminaDropdown
              ariaLabel="Select Brinsharp studio theme"
              value={themeId}
              onChange={(val) => {
                setThemeId(val);
                setAccentOverride('');
              }}
              variant="pill"
              size="sm"
              menuWidth={244}
              leading={<Palette className="h-3.5 w-3.5 text-[var(--subtle)]" />}
              options={LUMINA_THEMES.map((t) => ({
                value: t.id,
                label: t.name,
                description: t.description,
                swatch: t.textAccent,
                badge: t.isDark ? 'Dark' : 'Light',
                section: t.isDark ? 'Dark Studio Themes (14)' : 'Light Studio Themes (4)',
              }))}
            />
          </div>

          <div className="shrink-0">
            <PreviewBackdropPopover
              backdrop={backdrop}
              onChange={setBackdrop}
              onPresetSelected={onBackdropPresetChange}
            />
          </div>
        </div>

        <p className="hidden shrink-0 font-mono text-[11px] text-[var(--subtle)] lg:block">
          18 themes · 14 wallpapers · 28 languages
        </p>
      </div>

      {/* Real Lumina AppBackdrop Stage wrapping the Desktop Window Frame */}
      <div
        className="relative overflow-hidden rounded-[14px] border border-[var(--line)] transition-all duration-200"
        style={{
          padding: backdrop.enabled ? `${Math.min(backdrop.padding, 10)}px` : '0px',
          backgroundColor: th.bgActivityBar,
        }}
      >
        {backdrop.enabled && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute overflow-hidden"
              style={
                backdrop.blur > 0
                  ? { inset: '-24px', width: 'calc(100% + 48px)', height: 'calc(100% + 48px)' }
                  : { inset: 0 }
              }
            >
              <img
                src={resolveWallpaperSrc(backdrop.presetId, backdrop.customImage)}
                alt=""
                draggable={false}
                className="h-full w-full object-cover object-center"
                style={
                  backdrop.blur > 0
                    ? { filter: `blur(${backdrop.blur}px)`, transform: 'scale(1.04)' }
                    : undefined
                }
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: `rgba(0,0,0,${backdrop.dim / 100})` }}
            />
          </>
        )}

        {/* Authentic Lumina Desktop Window Shell */}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="relative z-10 overflow-hidden border shadow-[0_24px_60px_-18px_rgba(0,0,0,0.48)] transition-all duration-150"
          style={{
            borderRadius: backdrop.enabled ? `${backdrop.borderRadius}px` : '12px',
            backgroundColor: th.bgActivityBar,
            borderColor: backdrop.enabled ? 'rgba(255,255,255,0.16)' : th.borderSubtle,
            color: th.textMain,
            backgroundImage: !backdrop.enabled
              ? `radial-gradient(ellipse 62% 48% at 0% 100%, ${accent}22 0%, transparent 72%), radial-gradient(ellipse 60% 46% at 100% 100%, ${accent}1e 0%, transparent 72%)`
              : undefined,
          }}
        >
          {!zenMode && (
            <PreviewTitleBar
              th={th}
              baseAccent={baseTheme.textAccent}
              accent={accent}
              accentOverride={accentOverride}
              leftOpen={leftOpen}
              workspaceId={workspaceId}
              activeNoteTitle={activeNote.title}
              activeLocale={activeLocale}
              localeCode={localeCode}
              dropdownPalette={dropdownPalette}
              onToggleLeft={() => setLeftOpen((o) => !o)}
              onWorkspaceChange={setWorkspaceId}
              onLocaleChange={setLocaleCode}
              onOpenDailyNote={() => openNote('reactor-graph')}
              onAccentChange={setAccentOverride}
              onEnterZen={() => setZenMode(true)}
            />
          )}

          <div
            className="flex min-h-[380px] sm:min-h-[440px]"
            style={{ padding: modernUi ? '4px' : '0', gap: modernUi ? '4px' : '0' }}
          >
            {!zenMode && (
              <PreviewSidebar
                th={th}
                copy={copy}
                islandBorder={islandBorder}
                leftOpen={leftOpen}
                rightOpen={rightOpen}
                activeSurface={activeSurface}
                inspectorTab={inspectorTab}
                terminalOpen={terminalOpen}
                explorerTab={explorerTab}
                searchQuery={searchQuery}
                expandedFolders={expandedFolders}
                notes={notes}
                activeNoteId={activeNoteId}
                onToggleLeft={() => setLeftOpen((o) => !o)}
                onSetSurface={setActiveSurface}
                onOpenInspectorTab={(tab) => {
                  setRightOpen(true);
                  setInspectorTab(tab);
                }}
                onToggleTerminal={() => setTerminalOpen((o) => !o)}
                onCycleTheme={() => {
                  const idx = LUMINA_THEMES.findIndex((t) => t.id === themeId);
                  setThemeId(LUMINA_THEMES[(idx + 1) % LUMINA_THEMES.length].id);
                  setAccentOverride('');
                }}
                onOpenNote={openNote}
                onExplorerTabChange={setExplorerTab}
                onSearchChange={setSearchQuery}
                onToggleFolder={(id) =>
                  setExpandedFolders((prev) => ({ ...prev, [id]: !prev[id] }))
                }
              />
            )}

            <PreviewSurfaces
              th={th}
              copy={copy}
              islandBorder={islandBorder}
              modernUi={modernUi}
              zenMode={zenMode}
              activeSurface={activeSurface}
              openTabs={openTabs}
              notes={notes}
              activeNote={activeNote}
              editingRaw={editingRaw}
              showLocalGraphModal={showLocalGraphModal}
              terminalOpen={terminalOpen}
              copiedId={copiedId}
              dropdownPalette={dropdownPalette}
              noteCover={
                activeNote.id in noteCovers
                  ? noteCovers[activeNote.id]
                  : DEFAULT_NOTE_COVERS[activeNote.id] ?? null
              }
              canvasNodes={canvasNodes}
              termHistory={termHistory}
              termInput={termInput}
              onSelectTab={(id) => {
                setActiveNoteId(id);
                setActiveSurface('editor');
              }}
              onCloseTab={closeTab}
              onExitZen={() => setZenMode(false)}
              onCopyPath={() => copyText('crumb', activeNote.title)}
              onOpenAi={() => {
                setRightOpen(true);
                setInspectorTab('ai');
              }}
              onOpenRight={() => setRightOpen(true)}
              onToggleTerminal={(open) =>
                setTerminalOpen((prev) => (typeof open === 'boolean' ? open : !prev))
              }
              onToggleLocalGraph={() => setShowLocalGraphModal((s) => !s)}
              onToggleLearned={() =>
                setNotes((prev) =>
                  prev.map((n) => (n.id === activeNote.id ? { ...n, learned: !n.learned } : n))
                )
              }
              onNoteOption={handleNoteOption}
              onUpdateRawBody={(val) =>
                setNotes((prev) =>
                  prev.map((n) => (n.id === activeNote.id ? { ...n, rawBody: val } : n))
                )
              }
              onCoverChange={(next) =>
                setNoteCovers((prev) => ({ ...prev, [activeNote.id]: next }))
              }
              onOpenNote={openNote}
              onMoveCanvasNode={(id, x, y) =>
                setCanvasNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)))
              }
              onSetSurface={setActiveSurface}
              onTermInputChange={setTermInput}
              onRunCmd={handleRunCmd}
            />

            {!zenMode && rightOpen && (
              <PreviewInspector
                th={th}
                copy={copy}
                islandBorder={islandBorder}
                inspectorTab={inspectorTab}
                activeNote={activeNote}
                activeLocale={activeLocale}
                notes={notes}
                wordCount={wordCount}
                charCount={charCount}
                readTime={readTime}
                aiMode={aiMode}
                diffState={diffState}
                chatMessages={chatMessages}
                chatInput={chatInput}
                onTabChange={setInspectorTab}
                onOpenNote={openNote}
                onAiModeChange={setAiMode}
                onDiffStateChange={setDiffState}
                onChatInputChange={setChatInput}
                onSendChat={handleSendChat}
                onCopyStats={() => copyText('stats', activeNote.rawBody)}
                onClose={() => setRightOpen(false)}
              />
            )}
          </div>

          {!zenMode && (
            <div
              className="flex h-[26px] items-center justify-between gap-3 border-t px-3 font-mono text-[10px] select-none"
              style={{
                backgroundColor: th.bgActivityBar,
                borderColor: th.borderDim,
                color: th.textFaint,
              }}
            >
              <div className="flex items-center gap-3">
                <span style={{ color: th.textAccent }}>{latestTag}</span>
                <span className="hidden sm:inline">branch: lumina-language</span>
                <span className="tabular-nums">
                  {activeLocale.shortCode} · {activeLocale.dir.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTerminalOpen((o) => !o)}
                  className="inline-flex items-center gap-1 hover:opacity-80"
                  style={{ color: terminalOpen ? th.textAccent : th.textMuted }}
                >
                  <TerminalIcon className="h-2.5 w-2.5" />
                  <span>Terminal</span>
                </button>
                <span
                  className="hidden rounded-[3px] px-1.5 py-0.5 sm:inline"
                  style={{ backgroundColor: th.bgActive, color: th.textAccent }}
                >
                  Ln 1, Col 1
                </span>
                <span className="hidden md:inline">{th.name}</span>
                <span>UTF-8</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
