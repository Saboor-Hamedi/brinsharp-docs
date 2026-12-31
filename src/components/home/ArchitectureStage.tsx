import { useState } from 'react';
import { ArrowDown } from 'lucide-react';

type StageMode = 'core' | 'canvas' | 'terminal';

const STAGE_CONTENT: Record<
  StageMode,
  {
    tab: string;
    shortTab: string;
    leftKicker: string;
    leftTitle: string;
    leftSub: string;
    midKicker: string;
    midTitle: string;
    rightKicker: string;
    rightTitle: string;
    rightSub: string;
    pillars: { k: string; t: string; d: string }[];
  }
> = {
  core: {
    tab: 'Rust Core',
    shortTab: 'Rust Core',
    leftKicker: 'LOCAL VAULT',
    leftTitle: '.md & .canvas',
    leftSub: 'Plain UTF-8 files on disk',
    midKicker: 'RAYON ENGINE',
    midTitle: 'lumina_core',
    rightKicker: 'DESKTOP SHELL',
    rightTitle: 'Tauri 2.0 + React 19',
    rightSub: 'spawn_blocking · Raw IPC',
    pillars: [
      {
        k: '01 / DIRECT LINKING',
        t: 'Zero Node.js bridge overhead',
        d: 'crates/lumina_core links directly inside the Tauri 2.0 binary—no heavy sidecar parsing your vault.',
      },
      {
        k: '02 / PARALLEL SCANNING',
        t: 'Sub-millisecond fuzzy search',
        d: 'Multithreaded Rayon traversal indexes large Markdown folders and computes graph topology on demand.',
      },
      {
        k: '03 / BINARY STREAMING',
        t: 'Responsive async IPC',
        d: 'Disk reads and exports run on worker threads while media and ZIP archives stream via tauri::ipc::Response.',
      },
    ],
  },
  canvas: {
    tab: 'Canvas & Graph',
    shortTab: 'Canvas',
    leftKicker: 'WHITEBOARD',
    leftTitle: 'Infinite .canvas',
    leftSub: 'Magnetic ports & shapes',
    midKicker: 'GRAPH TOPOLOGY',
    midTitle: 'Cluster Physics',
    rightKicker: 'VIEWPORTS',
    rightTitle: '2D & 3D WebGL',
    rightSub: 'Persistent coordinates',
    pillars: [
      {
        k: '01 / FREEFORM BOARDS',
        t: 'Spatial diagrams on disk',
        d: 'Arrange custom shapes, grouped cards, and orthogonal arrows inside plain-text .canvas files next to your notes.',
      },
      {
        k: '02 / KNOWLEDGE GRAPH',
        t: '2D canvas & 3D WebGL views',
        d: 'Inspect cross-linked clusters with persistent node coordinates that stay anchored when you reopen a vault.',
      },
      {
        k: '03 / SPLIT WORKFLOWS',
        t: 'Side-by-side writing and thinking',
        d: 'Pair a diagram, CodeMirror 6 editor, Brinsharp AI, and embedded browser across resizable columns.',
      },
    ],
  },
  terminal: {
    tab: 'Terminal & AI',
    shortTab: 'Terminal',
    leftKicker: 'EMBEDDED SHELL',
    leftTitle: 'ConPTY / PTY',
    leftSub: 'portable-pty · Ctrl + J',
    midKicker: 'SAFETY LAYER',
    midTitle: 'Diff Approval',
    rightKicker: 'AI COPILOT',
    rightTitle: 'Ollama & Cloud',
    rightSub: 'Planning · Execution · Research',
    pillars: [
      {
        k: '01 / REAL PSEUDOTERMINAL',
        t: 'Shells survive Zen Mode',
        d: 'Run Git Bash, PowerShell, Zsh, vim, ssh, or Python inside Brinsharp—active jobs keep running when chrome hides.',
      },
      {
        k: '02 / HUMAN-IN-THE-LOOP AI',
        t: 'Approve / Reject inline diffs',
        d: 'Work offline with Ollama or connect DeepSeek, OpenAI, or Claude with inline diff cards and multi-file Undo.',
      },
      {
        k: '03 / EXPORT FIDELITY',
        t: '18 themes & 6 export formats',
        d: 'Switch between 14 dark and 4 light themes and export to HTML, Markdown, TXT, PDF with TOC, Word, or ZIP.',
      },
    ],
  },
};

export function ArchitectureStage() {
  const [stageMode, setStageMode] = useState<StageMode>('core');
  const currentStage = STAGE_CONTENT[stageMode];

  return (
    <section
      id="architecture"
      className="border-t border-[var(--line)] bg-[var(--page)] py-14 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[var(--signal)] sm:text-[12px]">
              02 / NATIVE ARCHITECTURE
            </p>
            <h2 className="text-balance mt-2.5 font-display text-[clamp(1.85rem,4.4vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--text)]">
              Built around plain files and Rust.
            </h2>
          </div>

          <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 sm:inline-flex sm:w-fit sm:rounded-full">
            {(Object.keys(STAGE_CONTENT) as StageMode[]).map((mode) => {
              const active = stageMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStageMode(mode)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-colors sm:rounded-full sm:px-4 ${
                    active
                      ? 'bg-[var(--text)] text-[var(--page)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <span className="sm:hidden">{STAGE_CONTENT[mode].shortTab}</span>
                  <span className="hidden sm:inline">{STAGE_CONTENT[mode].tab}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:mt-10 sm:p-8 lg:p-10">
          {/* Compact Native Vertical Flow on Mobile (zero horizontal scroll) */}
          <div className="flex flex-col items-stretch gap-2 md:hidden" aria-label={`${currentStage.tab} architecture flow`}>
            <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--page)] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[var(--signal)]">
                  {currentStage.leftKicker}
                </span>
                <span className="font-mono text-[10.5px] text-[var(--subtle)]">
                  {currentStage.leftSub}
                </span>
              </div>
              <p className="mt-1 font-display text-[16px] font-bold text-[var(--text)]">
                {currentStage.leftTitle}
              </p>
            </div>

            <div className="flex items-center justify-center py-0.5 text-[var(--signal)]">
              <ArrowDown className="h-3.5 w-3.5 animate-pulse" />
            </div>

            <div className="rounded-xl border border-dashed border-[var(--signal)]/60 bg-[var(--soft)] px-4 py-2.5 text-center">
              <span className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[var(--signal)]">
                {currentStage.midKicker}
              </span>
              <p className="mt-0.5 font-display text-[15px] font-bold text-[var(--text)]">
                {currentStage.midTitle}
              </p>
            </div>

            <div className="flex items-center justify-center py-0.5 text-[var(--signal)]">
              <ArrowDown className="h-3.5 w-3.5 animate-pulse" />
            </div>

            <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--page)] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold tracking-[0.1em] text-[var(--signal)]">
                  {currentStage.rightKicker}
                </span>
                <span className="font-mono text-[10.5px] text-[var(--subtle)]">
                  {currentStage.rightSub}
                </span>
              </div>
              <p className="mt-1 font-display text-[16px] font-bold text-[var(--text)]">
                {currentStage.rightTitle}
              </p>
            </div>
          </div>

          {/* Crisp Horizontal SVG Diagram on Desktop */}
          <div className="hidden md:block">
            <svg
              viewBox="0 0 1120 184"
              className="h-auto w-full"
              fill="none"
              role="img"
              aria-label={`${currentStage.tab} architecture diagram`}
            >
              <rect x="16" y="28" width="276" height="128" rx="16" fill="var(--page)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="44" y="62" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600" letterSpacing="1.2">
                {currentStage.leftKicker}
              </text>
              <text x="44" y="100" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="22" fontWeight="700">
                {currentStage.leftTitle}
              </text>
              <text x="44" y="128" fill="var(--muted)" fontFamily="JetBrains Mono, monospace" fontSize="11.5">
                {currentStage.leftSub}
              </text>

              <rect x="430" y="44" width="260" height="96" rx="16" fill="var(--soft)" stroke="var(--text)" strokeWidth="1.5" strokeDasharray="6 6" />
              <text x="560" y="80" textAnchor="middle" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="10.5" fontWeight="700" letterSpacing="1.2">
                {currentStage.midKicker}
              </text>
              <text x="560" y="110" textAnchor="middle" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="18" fontWeight="700">
                {currentStage.midTitle}
              </text>

              <path d="M 292 92 L 430 92 M 690 92 L 828 92" stroke="var(--text)" strokeWidth="2" />
              <circle r="5.5" fill="var(--signal)">
                <animateMotion dur="2.6s" repeatCount="indefinite" path="M 292 92 L 828 92" />
              </circle>

              <rect x="828" y="28" width="276" height="128" rx="16" fill="var(--page)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="856" y="62" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600" letterSpacing="1.2">
                {currentStage.rightKicker}
              </text>
              <text x="856" y="100" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="22" fontWeight="700">
                {currentStage.rightTitle}
              </text>
              <text x="856" y="128" fill="var(--muted)" fontFamily="JetBrains Mono, monospace" fontSize="11.5">
                {currentStage.rightSub}
              </text>
            </svg>
          </div>

          {/* Tight, Scannable Pillars */}
          <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[var(--line)] pt-5 sm:mt-8 sm:gap-7 sm:pt-7 md:grid-cols-3">
            {currentStage.pillars.map((p) => (
              <div key={p.k}>
                <p className="font-mono text-[10.5px] font-semibold tracking-[0.08em] text-[var(--signal)] sm:text-[11px]">
                  {p.k}
                </p>
                <h3 className="mt-1.5 font-display text-[15.5px] font-semibold text-[var(--text)] sm:mt-2 sm:text-[17px]">
                  {p.t}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--muted)] sm:mt-2 sm:text-sm">
                  {p.d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
