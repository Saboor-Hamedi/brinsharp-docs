import React, { useMemo, useRef } from 'react';
import {
  Bot,
  Check,
  ChevronRight,
  CloudUpload,
  Copy,
  FileText,
  Folder,
  Mic,
  Minimize2,
  MoreHorizontal,
  Network,
  X,
} from 'lucide-react';
import {
  CANVAS_LINKS,
  CanvasNode,
  LOCAL_GRAPH_EDGES,
  LOCAL_GRAPH_NODES,
  LocalizedUiCopy,
  LuminaThemePreset,
  SimNote,
} from '../../data/luminaPreviewData';
import { NoteCoverConfig } from '../../data/luminaWallpapers';
import { DropdownPalette, LuminaDropdown } from '../LuminaDropdown';
import { MetaBackgroundBanner } from '../MetaBackgroundBanner';

interface PreviewSurfacesProps {
  th: LuminaThemePreset;
  copy: LocalizedUiCopy;
  islandBorder: string;
  modernUi: boolean;
  zenMode: boolean;
  activeSurface: 'editor' | 'canvas' | 'graph';
  openTabs: string[];
  notes: SimNote[];
  activeNote: SimNote;
  editingRaw: boolean;
  showLocalGraphModal: boolean;
  terminalOpen: boolean;
  copiedId: string | null;
  dropdownPalette: DropdownPalette;
  noteCover: NoteCoverConfig | null;
  canvasNodes: CanvasNode[];
  termHistory: string[];
  termInput: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (e: React.MouseEvent, id: string) => void;
  onExitZen: () => void;
  onCopyPath: () => void;
  onOpenAi: () => void;
  onOpenRight: () => void;
  onToggleTerminal: (open?: boolean) => void;
  onToggleLocalGraph: () => void;
  onToggleLearned: () => void;
  onNoteOption: (action: string) => void;
  onUpdateRawBody: (val: string) => void;
  onCoverChange: (next: NoteCoverConfig | null) => void;
  onOpenNote: (id: string) => void;
  onMoveCanvasNode: (id: string, x: number, y: number) => void;
  onSetSurface: (surface: 'editor' | 'canvas' | 'graph') => void;
  onTermInputChange: (val: string) => void;
  onRunCmd: (e: React.FormEvent) => void;
}

export function PreviewSurfaces({
  th,
  copy,
  islandBorder,
  modernUi,
  zenMode,
  activeSurface,
  openTabs,
  notes,
  activeNote,
  editingRaw,
  showLocalGraphModal,
  terminalOpen,
  copiedId,
  dropdownPalette,
  noteCover,
  canvasNodes,
  termHistory,
  termInput,
  onSelectTab,
  onCloseTab,
  onExitZen,
  onCopyPath,
  onOpenAi,
  onOpenRight,
  onToggleTerminal,
  onToggleLocalGraph,
  onToggleLearned,
  onNoteOption,
  onUpdateRawBody,
  onCoverChange,
  onOpenNote,
  onMoveCanvasNode,
  onSetSurface,
  onTermInputChange,
  onRunCmd,
}: PreviewSurfacesProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; ox: number; oy: number } | null>(null);
  const nodeMap = useMemo(() => new Map(canvasNodes.map((n) => [n.id, n])), [canvasNodes]);

  const handleCanvasDown = (e: React.PointerEvent, node: CanvasNode) => {
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      id: node.id,
      ox: e.clientX - rect.left - node.x,
      oy: e.clientY - rect.top - node.y,
    };
  };

  const handleCanvasMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const { id, ox, oy } = dragRef.current;
    const x = Math.max(8, Math.min(rect.width - 148, e.clientX - rect.left - ox));
    const y = Math.max(8, Math.min(rect.height - 62, e.clientY - rect.top - oy));
    onMoveCanvasNode(id, x, y);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
      <div
        className={`relative flex min-h-[430px] flex-1 flex-col overflow-hidden ${islandBorder}`}
        style={{ backgroundColor: th.bgEditor, borderColor: th.borderDim }}
      >
        {/* Tab Bar */}
        <div
          className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b px-1.5"
          style={{ backgroundColor: th.bgSidebar, borderColor: th.borderDim }}
        >
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
            {openTabs.map((tabId) => {
              const note = notes.find((n) => n.id === tabId);
              if (!note) return null;
              const active = activeSurface === 'editor' && activeNote.id === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => onSelectTab(tabId)}
                  className="group flex h-[26px] shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-[11px] transition-colors"
                  style={{
                    backgroundColor: active ? th.bgEditor : 'transparent',
                    color: active ? th.textMain : th.textFaint,
                  }}
                >
                  <FileText
                    className="h-3 w-3 shrink-0"
                    style={{ color: active ? th.textAccent : th.textFaint }}
                  />
                  <span className="max-w-[140px] truncate">{note.tabLabel}</span>
                  {openTabs.length > 1 && (
                    <span
                      onClick={(e) => onCloseTab(e, tabId)}
                      className="rounded p-0.5 opacity-60 transition-opacity hover:opacity-100"
                    >
                      <X className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {zenMode && (
            <button
              type="button"
              onClick={onExitZen}
              className="inline-flex shrink-0 items-center gap-1 rounded-[5px] px-2 py-0.5 font-mono text-[10px] font-medium"
              style={{ backgroundColor: th.bgActive, color: th.textAccent }}
            >
              <Minimize2 className="h-2.5 w-2.5" />
              Exit Zen
            </button>
          )}
        </div>

        {/* Breadcrumbs Bar */}
        {activeSurface === 'editor' && (
          <div
            className="flex h-[28px] shrink-0 items-center gap-1.5 border-b px-4 font-mono text-[10.5px]"
            style={{ borderColor: th.borderDim, color: th.textFaint }}
          >
            <span className="inline-flex items-center gap-1" style={{ color: th.textAccent }}>
              <Folder className="h-3 w-3" />
              Workspace
            </span>
            <ChevronRight className="h-2.5 w-2.5" />
            <span className="max-w-[130px] truncate">{activeNote.folder}</span>
            <ChevronRight className="h-2.5 w-2.5" />
            <span className="truncate font-medium" style={{ color: th.textMain }}>
              {activeNote.title}
            </span>
            <button
              type="button"
              onClick={onCopyPath}
              aria-label="Copy path"
              className="ml-auto rounded p-0.5 opacity-60 hover:opacity-100"
            >
              {copiedId === 'crumb' ? (
                <Check className="h-3 w-3" style={{ color: th.textAccent }} />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        )}

        {/* Editor Surface */}
        {activeSurface === 'editor' && (
          <div className="relative flex-1 overflow-y-auto px-6 py-4 sm:px-9">
            <div className="mb-5 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={onOpenAi}
                className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 transition-colors hover:bg-white/5"
                style={{ color: th.textMuted }}
              >
                <Bot className="h-3 w-3" />
                <span>{copy.askAi}</span>
              </button>
              <button
                type="button"
                onClick={onOpenRight}
                aria-label="Dictate"
                className="grid h-6 w-6 place-items-center rounded-[6px] hover:bg-white/5"
                style={{ color: th.textMuted }}
              >
                <Mic className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onToggleTerminal(true)}
                className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 hover:bg-white/5"
                style={{ color: th.textMuted }}
              >
                <CloudUpload className="h-3 w-3" />
                <span>Push</span>
              </button>

              <button
                type="button"
                onClick={onToggleLocalGraph}
                className="inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 font-medium transition-colors"
                style={{
                  backgroundColor: showLocalGraphModal ? th.bgActive : 'transparent',
                  borderColor: showLocalGraphModal ? th.textAccent : th.borderSubtle,
                  color: showLocalGraphModal ? th.textAccent : th.textMuted,
                }}
              >
                <Network className="h-3 w-3" />
                <span>{copy.localGraph}</span>
              </button>

              <button
                type="button"
                onClick={onToggleLearned}
                className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 transition-colors hover:bg-white/5"
                style={{ color: activeNote.learned ? th.textAccent : th.textMuted }}
              >
                <Check className="h-3 w-3" />
                <span>{copy.learned}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 px-1 font-mono text-[10.5px]">
                <span className="h-1 w-10 overflow-hidden rounded-full" style={{ backgroundColor: th.borderSubtle }}>
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${activeNote.progress}%`, backgroundColor: th.textAccent }}
                  />
                </span>
                <span className="tabular-nums" style={{ color: th.textAccent }}>
                  {activeNote.progress}%
                </span>
              </span>

              <LuminaDropdown
                ariaLabel="Note options"
                value=""
                onChange={onNoteOption}
                variant="ghost"
                size="xs"
                align="right"
                searchable={false}
                menuWidth={192}
                palette={dropdownPalette}
                triggerLabel={
                  <span className="inline-flex items-center gap-1" style={{ color: th.textMuted }}>
                    <MoreHorizontal className="h-3.5 w-3.5" />
                    <span>Options</span>
                  </span>
                }
                options={[
                  { value: 'edit', label: editingRaw ? 'Reading View' : 'Edit Raw Markdown' },
                  { value: 'graph', label: showLocalGraphModal ? 'Hide Local Graph' : 'Show Local Graph' },
                  { value: 'pin', label: activeNote.isPinned ? 'Unpin Note' : 'Pin Note' },
                  { value: 'canvas', label: 'Open Infinite Canvas' },
                  { value: 'terminal', label: terminalOpen ? 'Hide Terminal' : 'Open Terminal' },
                ]}
              />
            </div>

            {editingRaw ? (
              <textarea
                aria-label="Edit raw Markdown"
                value={activeNote.rawBody}
                onChange={(e) => onUpdateRawBody(e.target.value)}
                spellCheck={false}
                className="h-[290px] w-full resize-none rounded-lg border p-4 font-mono text-[12px] leading-relaxed focus:outline-none"
                style={{
                  backgroundColor: th.codeBg,
                  borderColor: th.borderSubtle,
                  color: th.textMain,
                }}
              />
            ) : (
              <div className="mx-auto max-w-[560px]">
                <MetaBackgroundBanner
                  cover={noteCover}
                  timestamp={`Updated ${activeNote.date}`}
                  palette={dropdownPalette}
                  onChange={onCoverChange}
                />

                <h3
                  className="font-display text-[26px] font-bold leading-tight tracking-tight"
                  style={{ color: th.textMain }}
                >
                  {activeNote.title}
                </h3>

                <p className="mt-2 font-mono text-[12px]" style={{ color: th.textMuted }}>
                  Date: <span style={{ color: th.textMain }}>{activeNote.date}</span>
                </p>

                <div
                  className="my-4 rounded-r-md border-l-2 py-2.5 pr-3 pl-3.5 text-[12.5px] italic leading-relaxed"
                  style={{
                    borderColor: th.textAccent,
                    backgroundColor: th.isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)',
                    color: th.textMuted,
                  }}
                >
                  {activeNote.callout}{' '}
                  {activeNote.calloutLinks.map((lnk) => (
                    <button
                      key={lnk}
                      type="button"
                      onClick={() => {
                        const found = notes.find((n) => n.title === lnk);
                        if (found) onOpenNote(found.id);
                      }}
                      className="mr-1.5 underline decoration-solid underline-offset-4 hover:opacity-80"
                      style={{ color: th.textAccent }}
                    >
                      {lnk}
                    </button>
                  ))}
                </div>

                <h4 className="mt-5 mb-2.5 font-display text-[17px] font-bold" style={{ color: th.textMain }}>
                  {activeNote.h2}
                </h4>

                <pre
                  dir="ltr"
                  className="overflow-x-auto rounded-lg border p-3.5 font-mono text-[11.5px] leading-[1.65]"
                  style={{ backgroundColor: th.codeBg, borderColor: th.borderDim, color: th.textMain }}
                >
                  <code>
                    {activeNote.code.split('\n').map((line, idx) => (
                      <div key={idx}>
                        {line.split(/("[^"]*")/g).map((seg, j) =>
                          seg.startsWith('"') ? (
                            <span key={j} style={{ color: th.iconTertiary }}>
                              {seg}
                            </span>
                          ) : (
                            <span key={j}>{seg}</span>
                          )
                        )}
                      </div>
                    ))}
                  </code>
                </pre>
              </div>
            )}

            {/* Floating Local Graph Modal */}
            {showLocalGraphModal && !editingRaw && (
              <div
                className="lumina-popover-enter absolute top-[54px] left-1/2 z-20 hidden w-[330px] -translate-x-1/2 overflow-hidden rounded-[12px] border sm:block"
                style={{
                  backgroundColor: th.bgSidebar,
                  borderColor: th.borderSubtle,
                  boxShadow: '0 22px 50px rgba(0,0,0,0.45)',
                }}
              >
                <div
                  className="flex items-center justify-between border-b px-3 py-1.5 font-mono text-[10px]"
                  style={{ borderColor: th.borderDim, color: th.textFaint }}
                >
                  <span className="tabular-nums">6 FPS · 0.3ms · 9N · 52L</span>
                  <button
                    type="button"
                    aria-label="Close local graph"
                    onClick={onToggleLocalGraph}
                    className="rounded p-0.5 hover:bg-white/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <svg viewBox="0 0 330 198" className="block h-[192px] w-full">
                  {LOCAL_GRAPH_EDGES.map(([aId, bId]) => {
                    const a = LOCAL_GRAPH_NODES.find((n) => n.id === aId)!;
                    const b = LOCAL_GRAPH_NODES.find((n) => n.id === bId)!;
                    return (
                      <line
                        key={`${aId}-${bId}`}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={th.textFaint}
                        strokeOpacity="0.45"
                        strokeWidth="1"
                      />
                    );
                  })}
                  {LOCAL_GRAPH_NODES.map((n) => (
                    <g key={n.id}>
                      <circle cx={n.x} cy={n.y} r={n.r} fill={n.color} />
                      {n.label && (
                        <text
                          x={n.x}
                          y={n.y + 23}
                          textAnchor="middle"
                          fontFamily="DM Sans, sans-serif"
                          fontSize="10"
                          fontWeight="600"
                          fill={th.textMain}
                        >
                          {n.label}
                        </text>
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </div>
        )}

        {/* Infinite .canvas Whiteboard */}
        {activeSurface === 'canvas' && (
          <div
            ref={canvasRef}
            onPointerMove={handleCanvasMove}
            onPointerUp={() => (dragRef.current = null)}
            onPointerLeave={() => (dragRef.current = null)}
            className="relative flex-1 overflow-hidden select-none"
            style={{
              backgroundColor: th.bgEditor,
              backgroundImage: `radial-gradient(${th.textFaint}44 1px, transparent 1px)`,
              backgroundSize: '20px 20px',
            }}
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full">
              {CANVAS_LINKS.map(([aId, bId]) => {
                const a = nodeMap.get(aId);
                const b = nodeMap.get(bId);
                if (!a || !b) return null;
                const x1 = a.x + 140;
                const y1 = a.y + 28;
                const x2 = b.x;
                const y2 = b.y + 28;
                const mx = (x1 + x2) / 2;
                return (
                  <path
                    key={`${aId}-${bId}`}
                    d={`M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`}
                    stroke={th.textAccent}
                    strokeWidth="1.5"
                    fill="none"
                  />
                );
              })}
            </svg>

            {canvasNodes.map((node) => (
              <div
                key={node.id}
                onPointerDown={(e) => handleCanvasDown(e, node)}
                className={`absolute w-[140px] cursor-grab px-3 py-2 active:cursor-grabbing ${
                  node.kind === 'sticky'
                    ? 'rounded-[4px] shadow-md'
                    : node.kind === 'db'
                    ? 'rounded-2xl border'
                    : 'rounded-[8px] border'
                }`}
                style={{
                  left: node.x,
                  top: node.y,
                  backgroundColor: node.kind === 'sticky' ? '#f5d97e' : th.bgPanel,
                  borderColor: node.kind === 'diamond' ? th.textAccent : th.borderSubtle,
                  color: node.kind === 'sticky' ? '#2c250e' : th.textMain,
                }}
              >
                <p className="font-display text-[11.5px] font-semibold">{node.label}</p>
                <p
                  className="font-mono text-[9.5px]"
                  style={{ color: node.kind === 'sticky' ? '#5e501f' : th.textFaint }}
                >
                  {node.sub}
                </p>
              </div>
            ))}

            <div
              className="pointer-events-none absolute right-3 bottom-3 h-14 w-24 rounded-md border p-1.5"
              style={{ backgroundColor: th.bgSidebar, borderColor: th.borderSubtle }}
            >
              <div className="relative h-full w-full">
                {canvasNodes.map((n) => (
                  <span
                    key={n.id}
                    className="absolute h-1.5 w-3 rounded-[1px]"
                    style={{
                      left: `${Math.min(82, (n.x / 540) * 100)}%`,
                      top: `${Math.min(78, (n.y / 280) * 100)}%`,
                      backgroundColor: n.kind === 'sticky' ? '#f5d97e' : th.textAccent,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Full Knowledge Graph View */}
        {activeSurface === 'graph' && (
          <div className="flex flex-1 items-center justify-center p-4">
            <svg viewBox="0 0 330 205" className="h-full max-h-[330px] w-full">
              {LOCAL_GRAPH_EDGES.map(([aId, bId]) => {
                const a = LOCAL_GRAPH_NODES.find((n) => n.id === aId)!;
                const b = LOCAL_GRAPH_NODES.find((n) => n.id === bId)!;
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={th.textAccent}
                    strokeOpacity="0.35"
                    strokeWidth="1.2"
                  />
                );
              })}
              {LOCAL_GRAPH_NODES.map((n) => (
                <g key={n.id} className="cursor-pointer" onClick={() => onSetSurface('editor')}>
                  <circle cx={n.x} cy={n.y} r={n.r + 2} fill={n.color} />
                  {n.label && (
                    <text
                      x={n.x}
                      y={n.y + 24}
                      textAnchor="middle"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize="9.5"
                      fill={th.textMain}
                    >
                      {n.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Persistent Integrated ConPTY Terminal Drawer */}
      {terminalOpen && (
        <div
          className={`overflow-hidden ${modernUi ? 'rounded-[10px] border' : 'border-t'}`}
          style={{ backgroundColor: th.codeBg, borderColor: th.borderSubtle }}
        >
          <div
            className="flex items-center justify-between border-b px-3 py-1 font-mono text-[10px]"
            style={{ borderColor: th.borderDim, color: th.textFaint }}
          >
            <span>portable-pty · ConPTY / Zsh · {zenMode ? 'alive in Zen Mode' : 'Ctrl+J'}</span>
            <button type="button" onClick={() => onToggleTerminal(false)} aria-label="Close terminal">
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="max-h-20 overflow-y-auto px-3 py-1.5 font-mono text-[10.5px] leading-relaxed">
            {termHistory.map((l, idx) => (
              <div key={idx} style={{ color: l.startsWith('$') ? th.textMain : th.textMuted }}>
                {l}
              </div>
            ))}
          </div>
          <form
            onSubmit={onRunCmd}
            className="flex items-center gap-2 border-t px-3 py-1 font-mono text-[10.5px]"
            style={{ borderColor: th.borderDim }}
          >
            <span style={{ color: th.textAccent }}>$</span>
            <input
              type="text"
              value={termInput}
              onChange={(e) => onTermInputChange(e.target.value)}
              placeholder='Type "help", "ls", "git status", or "clear"'
              className="w-full bg-transparent focus:outline-none"
              style={{ color: th.textMain }}
            />
          </form>
        </div>
      )}
    </div>
  );
}
