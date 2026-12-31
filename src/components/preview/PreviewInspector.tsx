import React from 'react';
import {
  Clock,
  Copy,
  FileText,
  Folder,
  Globe,
  Hash,
  Info,
  Link2,
  List,
  Pin,
  Send,
  Tag,
  Type,
  X,
} from 'lucide-react';
import {
  LocaleItem,
  LocalizedUiCopy,
  LuminaThemePreset,
  SimNote,
} from '../../data/luminaPreviewData';

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

interface PreviewInspectorProps {
  th: LuminaThemePreset;
  copy: LocalizedUiCopy;
  islandBorder: string;
  inspectorTab: 'details' | 'outline' | 'backlinks' | 'ai';
  activeNote: SimNote;
  activeLocale: LocaleItem;
  notes: SimNote[];
  wordCount: number;
  charCount: number;
  readTime: number;
  aiMode: 'Plan' | 'Execute' | 'Research';
  diffState: 'pending' | 'approved' | 'rejected';
  chatMessages: ChatMessage[];
  chatInput: string;
  onTabChange: (tab: 'details' | 'outline' | 'backlinks' | 'ai') => void;
  onOpenNote: (id: string) => void;
  onAiModeChange: (mode: 'Plan' | 'Execute' | 'Research') => void;
  onDiffStateChange: (state: 'pending' | 'approved' | 'rejected') => void;
  onChatInputChange: (val: string) => void;
  onSendChat: (e: React.FormEvent) => void;
  onCopyStats: () => void;
  onClose: () => void;
}

export function PreviewInspector({
  th,
  copy,
  islandBorder,
  inspectorTab,
  activeNote,
  activeLocale,
  notes,
  wordCount,
  charCount,
  readTime,
  aiMode,
  diffState,
  chatMessages,
  chatInput,
  onTabChange,
  onOpenNote,
  onAiModeChange,
  onDiffStateChange,
  onChatInputChange,
  onSendChat,
  onCopyStats,
  onClose,
}: PreviewInspectorProps) {
  return (
    <aside
      className={`hidden w-[252px] shrink-0 flex-col overflow-hidden lg:flex ${islandBorder}`}
      style={{ backgroundColor: th.bgSidebar, borderColor: th.borderDim }}
    >
      <div
        className="flex h-[34px] shrink-0 items-center gap-1 border-b px-2 text-[11px]"
        style={{ borderColor: th.borderDim }}
      >
        {[
          { id: 'details' as const, label: copy.details, icon: Info },
          { id: 'outline' as const, label: copy.outline, icon: List },
          { id: 'backlinks' as const, label: copy.backlinks, icon: Link2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = inspectorTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className="inline-flex h-[24px] items-center gap-1 rounded-[5px] px-2 transition-colors"
              style={{
                backgroundColor: active ? th.bgCard : 'transparent',
                color: active ? th.textMain : th.textFaint,
              }}
            >
              <Icon className="h-3 w-3" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-3 text-[11px]">
        {inspectorTab === 'details' && (
          <>
            <div className="mb-3 flex items-center justify-between border-b pb-2" style={{ borderColor: th.borderDim }}>
              <span className="font-mono text-[10px] font-semibold tracking-[0.06em]" style={{ color: th.textFaint }}>
                NOTE DETAILS
              </span>
              <span className="max-w-[120px] truncate text-[10.5px]" style={{ color: th.textMuted }}>
                {activeNote.title}
              </span>
            </div>

            <p className="mb-2 font-mono text-[9.5px] font-semibold tracking-[0.07em]" style={{ color: th.textFaint }}>
              {copy.properties}
            </p>

            <div className="space-y-1.5 font-mono text-[10.5px]">
              {[
                { icon: Hash, color: th.iconLove, k: 'id', v: activeNote.uid },
                { icon: Type, color: th.iconLove, k: 'title', v: activeNote.title },
                { icon: Folder, color: th.iconTertiary, k: 'location', v: activeNote.folder },
                { icon: Clock, color: th.iconSecondary, k: 'timestamp', v: activeNote.date },
                { icon: Globe, color: th.textAccent, k: 'language', v: activeLocale.englishName },
                { icon: Tag, color: th.textAccent, k: 'tags', v: activeNote.tags.join(', ') },
                { icon: Pin, color: th.iconTertiary, k: 'isPinned', v: String(activeNote.isPinned) },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.k} className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-2">
                    <span className="inline-flex items-center gap-1.5" style={{ color: th.textFaint }}>
                      <Icon className="h-3 w-3 shrink-0" style={{ color: row.color }} />
                      <span>{row.k}</span>
                    </span>
                    <span className="truncate font-medium" style={{ color: th.textMain }}>
                      {row.v}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="mt-5 mb-2 font-mono text-[9.5px] font-semibold tracking-[0.07em]" style={{ color: th.textFaint }}>
              {copy.stats}
            </p>

            <div className="space-y-1.5 font-mono text-[10.5px]">
              {[
                { label: 'characters', value: charCount.toLocaleString() },
                { label: 'words', value: wordCount.toLocaleString() },
                { label: 'readTime', value: `${readTime}m` },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between">
                  <span style={{ color: th.textFaint }}>{s.label}</span>
                  <span className="tabular-nums font-semibold" style={{ color: th.textMain }}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {inspectorTab === 'outline' && (
          <div className="space-y-1.5">
            <p className="mb-2 font-mono text-[10px] font-semibold" style={{ color: th.textFaint }}>
              DOCUMENT HEADINGS
            </p>
            <div className="rounded-[5px] px-2 py-1 text-[11.5px] font-medium" style={{ backgroundColor: th.bgActive, color: th.textAccent }}>
              H1 · {activeNote.title}
            </div>
            <div className="py-1 pl-3 text-[11px]" style={{ color: th.textMuted }}>
              H2 · {activeNote.h2}
            </div>
          </div>
        )}

        {inspectorTab === 'backlinks' && (
          <div className="space-y-1.5">
            <p className="mb-2 font-mono text-[10px] font-semibold" style={{ color: th.textFaint }}>
              LINKED MENTIONS ({activeNote.mentions})
            </p>
            {notes
              .filter((n) => n.id !== activeNote.id)
              .slice(0, 3)
              .map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onOpenNote(n.id)}
                  className="flex w-full items-center gap-2 rounded-[6px] border px-2.5 py-2 text-left transition-colors hover:bg-white/5"
                  style={{ borderColor: th.borderDim, color: th.textMain }}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: th.textAccent }} />
                  <span className="truncate">{n.title}</span>
                </button>
              ))}
          </div>
        )}

        {inspectorTab === 'ai' && (
          <div className="flex h-full flex-col">
            <div
              className="mb-2.5 grid grid-cols-3 gap-0.5 rounded-[6px] border p-0.5 text-[10px]"
              style={{ borderColor: th.borderDim, backgroundColor: th.bgActivityBar }}
            >
              {(['Plan', 'Execute', 'Research'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onAiModeChange(mode)}
                  className="rounded-[4px] py-1 font-medium"
                  style={{
                    backgroundColor: aiMode === mode ? th.bgCard : 'transparent',
                    color: aiMode === mode ? th.textMain : th.textFaint,
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-[7px] border px-2.5 py-2 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: msg.role === 'user' ? th.bgCard : th.bgEditor,
                    borderColor: th.borderDim,
                    color: msg.role === 'user' ? th.textMain : th.textMuted,
                  }}
                >
                  {msg.text}
                </div>
              ))}

              <div
                className="overflow-hidden rounded-[7px] border text-[10px]"
                style={{ borderColor: th.borderSubtle, backgroundColor: th.bgEditor }}
              >
                <div className="border-b px-2 py-1 font-mono" style={{ borderColor: th.borderDim, color: th.textFaint }}>
                  diff · {activeNote.tabLabel}
                </div>
                <div className="px-2 py-1.5 font-mono">
                  <div style={{ color: th.iconDanger }}>- ("FuelRod", "part", "Core")</div>
                  <div style={{ color: th.textAccent }}>+ ("FuelRod", "made_of", "Uranium")</div>
                </div>
                <div className="flex gap-1 border-t p-1.5" style={{ borderColor: th.borderDim }}>
                  {diffState === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onDiffStateChange('approved')}
                        className="flex-1 rounded-[4px] py-1 font-semibold text-black"
                        style={{ backgroundColor: th.textAccent }}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onDiffStateChange('rejected')}
                        className="flex-1 rounded-[4px] border py-1"
                        style={{ borderColor: th.borderSubtle, color: th.textMuted }}
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onDiffStateChange('pending')}
                      className="w-full text-center font-mono"
                      style={{ color: th.textAccent }}
                    >
                      {diffState === 'approved' ? 'Applied · Undo' : 'Rejected · Reset'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form
              onSubmit={onSendChat}
              className="mt-2 flex items-center gap-1.5 rounded-[7px] border px-2 py-1.5"
              style={{ borderColor: th.borderSubtle, backgroundColor: th.bgEditor }}
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => onChatInputChange(e.target.value)}
                placeholder="Ask Brinsharp AI…"
                className="min-w-0 flex-1 bg-transparent text-[11px] focus:outline-none"
                style={{ color: th.textMain }}
              />
              <button type="submit" aria-label="Send" style={{ color: th.textAccent }}>
                <Send className="h-3 w-3" />
              </button>
            </form>
          </div>
        )}
      </div>

      <div
        className="flex h-[28px] shrink-0 items-center justify-between border-t px-3 font-mono text-[10px]"
        style={{ borderColor: th.borderDim, color: th.textFaint }}
      >
        <span className="tabular-nums">
          {wordCount} {copy.words}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Copy summary" onClick={onCopyStats} className="hover:opacity-80">
            <Copy className="h-3 w-3" />
          </button>
          <button type="button" aria-label="Close inspector" onClick={onClose} className="hover:opacity-80">
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    </aside>
  );
}
