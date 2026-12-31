import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Compass,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  Mail,
  MessageSquare,
  Network,
  Palette,
  Pin,
  RefreshCw,
  Search,
  Star,
  Terminal as TerminalIcon,
} from 'lucide-react';
import {
  LocalizedUiCopy,
  LuminaThemePreset,
  SimNote,
  VAULT_FOLDERS,
} from '../../data/luminaPreviewData';

interface PreviewSidebarProps {
  th: LuminaThemePreset;
  copy: LocalizedUiCopy;
  islandBorder: string;
  leftOpen: boolean;
  rightOpen: boolean;
  activeSurface: 'editor' | 'canvas' | 'graph';
  inspectorTab: 'details' | 'outline' | 'backlinks' | 'ai';
  terminalOpen: boolean;
  explorerTab: 'notes' | 'starred';
  searchQuery: string;
  expandedFolders: Record<string, boolean>;
  notes: SimNote[];
  activeNoteId: string;
  onToggleLeft: () => void;
  onSetSurface: (surface: 'editor' | 'canvas' | 'graph') => void;
  onOpenInspectorTab: (tab: 'details' | 'outline' | 'backlinks' | 'ai') => void;
  onToggleTerminal: () => void;
  onCycleTheme: () => void;
  onOpenNote: (id: string) => void;
  onExplorerTabChange: (tab: 'notes' | 'starred') => void;
  onSearchChange: (q: string) => void;
  onToggleFolder: (folderId: string) => void;
}

export function PreviewSidebar({
  th,
  copy,
  islandBorder,
  leftOpen,
  rightOpen,
  activeSurface,
  inspectorTab,
  terminalOpen,
  explorerTab,
  searchQuery,
  expandedFolders,
  notes,
  activeNoteId,
  onToggleLeft,
  onSetSurface,
  onOpenInspectorTab,
  onToggleTerminal,
  onCycleTheme,
  onOpenNote,
  onExplorerTabChange,
  onSearchChange,
  onToggleFolder,
}: PreviewSidebarProps) {
  const activityItems = [
    {
      id: 'explorer',
      icon: BookOpen,
      label: 'Explorer',
      active: activeSurface === 'editor' && leftOpen,
      onClick: () => {
        onSetSurface('editor');
        onToggleLeft();
      },
    },
    {
      id: 'ai',
      icon: MessageSquare,
      label: 'Brinsharp AI',
      active: rightOpen && inspectorTab === 'ai',
      onClick: () => onOpenInspectorTab('ai'),
    },
    {
      id: 'calendar',
      icon: CalendarDays,
      label: 'Calendar',
      active: false,
      onClick: () => onOpenNote('reactor-graph'),
    },
    {
      id: 'graph',
      icon: Network,
      label: 'Knowledge Graph',
      active: activeSurface === 'graph',
      onClick: () => onSetSurface('graph'),
    },
    {
      id: 'canvas',
      icon: LayoutGrid,
      label: 'Infinite Canvas',
      active: activeSurface === 'canvas',
      onClick: () => onSetSurface('canvas'),
    },
    {
      id: 'terminal',
      icon: TerminalIcon,
      label: 'Terminal (Ctrl+J)',
      active: terminalOpen,
      onClick: onToggleTerminal,
    },
    {
      id: 'themes',
      icon: Palette,
      label: 'Cycle Studio Theme',
      active: false,
      onClick: onCycleTheme,
    },
    {
      id: 'browser',
      icon: Compass,
      label: 'Backlinks',
      active: rightOpen && inspectorTab === 'backlinks',
      onClick: () => onOpenInspectorTab('backlinks'),
    },
  ];

  return (
    <>
      {/* Left Unified Activity Bar */}
      <div
        className="hidden w-[40px] shrink-0 flex-col items-center justify-between py-2 sm:flex"
        style={{ backgroundColor: th.bgActivityBar }}
      >
        <div className="flex flex-col items-center gap-1.5">
          {activityItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={item.label}
                aria-label={item.label}
                className="grid h-8 w-8 place-items-center rounded-[8px] transition-colors"
                style={{
                  backgroundColor: item.active ? th.bgCard : 'transparent',
                  color: item.active ? th.textMain : th.textFaint,
                }}
              >
                <Icon className="h-[16px] w-[16px]" strokeWidth={1.75} />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          title="Release Notes & Updates"
          aria-label="Updates"
          onClick={() => onOpenNote('database-layer')}
          className="relative grid h-8 w-8 place-items-center rounded-[8px] transition-colors hover:bg-white/5"
          style={{ color: th.textFaint }}
        >
          <Mail className="h-[15px] w-[15px]" />
          <span
            className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: th.iconDanger }}
          />
        </button>
      </div>

      {/* Left Explorer Sidebar */}
      {leftOpen && (
        <aside
          className={`hidden w-[224px] shrink-0 flex-col p-2.5 md:flex ${islandBorder}`}
          style={{ backgroundColor: th.bgSidebar, borderColor: th.borderDim }}
        >
          <div
            className="flex h-[30px] items-center gap-2 rounded-[7px] border px-2.5"
            style={{ backgroundColor: th.bgActivityBar, borderColor: th.borderDim }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" style={{ color: th.textFaint }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={copy.search}
              className="min-w-0 flex-1 bg-transparent text-[11.5px] focus:outline-none"
              style={{ color: th.textMain }}
            />
          </div>

          <div
            className="mt-2 grid grid-cols-2 gap-1 rounded-[7px] border p-0.5"
            style={{ backgroundColor: th.bgActivityBar, borderColor: th.borderDim }}
          >
            <button
              type="button"
              onClick={() => onExplorerTabChange('notes')}
              className="flex h-[24px] items-center justify-center rounded-[5px] transition-colors"
              aria-label="All notes"
              style={{
                backgroundColor: explorerTab === 'notes' ? th.bgActive : 'transparent',
                color: explorerTab === 'notes' ? th.textAccent : th.textFaint,
              }}
            >
              <FileText className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onExplorerTabChange('starred')}
              className="flex h-[24px] items-center justify-center rounded-[5px] transition-colors"
              aria-label="Pinned notes"
              style={{
                backgroundColor: explorerTab === 'starred' ? th.bgActive : 'transparent',
                color: explorerTab === 'starred' ? th.textAccent : th.textFaint,
              }}
            >
              <Star className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 mb-1.5 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] font-semibold tracking-[0.06em]" style={{ color: th.textFaint }}>
              {explorerTab === 'starred'
                ? `${notes.filter((n) => n.isPinned).length} PINNED`
                : `249 ${copy.notes}`}
            </span>
            <div className="flex items-center gap-1" style={{ color: th.textFaint }}>
              <FilePlus2 className="h-3 w-3 cursor-pointer hover:opacity-80" />
              <FolderPlus className="h-3 w-3 cursor-pointer hover:opacity-80" />
              <RefreshCw className="h-3 w-3 cursor-pointer hover:opacity-80" />
            </div>
          </div>

          <div className="flex-1 space-y-0.5 overflow-y-auto pr-0.5">
            {explorerTab === 'starred' ? (
              notes
                .filter((n) => n.isPinned)
                .map((n) => {
                  const active = activeNoteId === n.id && activeSurface === 'editor';
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onOpenNote(n.id)}
                      className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[11.5px]"
                      style={{
                        backgroundColor: active ? th.bgActive : 'transparent',
                        color: active ? th.textAccent : th.textMuted,
                      }}
                    >
                      <Pin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{n.tabLabel}</span>
                    </button>
                  );
                })
            ) : (
              VAULT_FOLDERS.filter(
                (f) =>
                  !searchQuery.trim() ||
                  f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  f.children?.some((c) => c.label.toLowerCase().includes(searchQuery.toLowerCase()))
              ).map((folder) => {
                const isExpanded = Boolean(expandedFolders[folder.id]);
                return (
                  <div key={folder.id}>
                    <button
                      type="button"
                      onClick={() => onToggleFolder(folder.id)}
                      className="flex w-full items-center justify-between gap-1.5 rounded-[5px] px-1.5 py-1 text-left text-[11.5px] transition-colors hover:bg-white/[0.04]"
                      style={{ color: th.textMain }}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <ChevronRight
                          className={`h-3 w-3 shrink-0 transition-transform ${
                            isExpanded ? 'rotate-90' : ''
                          }`}
                          style={{ color: th.textFaint }}
                        />
                        <Folder
                          className="h-3.5 w-3.5 shrink-0"
                          style={{
                            color: folder.id === 'nuclear' ? '#38bdf8' : th.folderColor,
                          }}
                        />
                        <span className="truncate font-medium">{folder.name}</span>
                      </span>
                      <span
                        className="tabular-nums shrink-0 font-mono text-[10px]"
                        style={{ color: th.textFaint }}
                      >
                        {folder.count}
                      </span>
                    </button>

                    {isExpanded && folder.children && (
                      <div className="mt-0.5 space-y-0.5 pl-6">
                        {folder.children.map((ch) => {
                          const isActive =
                            ch.isNoteId === activeNoteId && activeSurface === 'editor';
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => ch.isNoteId && onOpenNote(ch.isNoteId)}
                              className="flex w-full items-center gap-1.5 rounded-[5px] px-2 py-1 text-left text-[11px] transition-colors hover:bg-white/[0.04]"
                              style={{
                                backgroundColor: isActive ? th.bgActive : 'transparent',
                                color: isActive ? th.textAccent : th.textMuted,
                              }}
                            >
                              <FileText
                                className="h-3 w-3 shrink-0"
                                style={{ color: isActive ? th.textAccent : th.textFaint }}
                              />
                              <span className="truncate">{ch.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}
    </>
  );
}
