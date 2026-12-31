import { useState } from 'react';

type StageMode = 'core' | 'canvas' | 'terminal';

const STAGE_CONTENT: Record<
  StageMode,
  {
    tab: string;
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
        d: 'crates/lumina_core links directly inside the Tauri 2.0 binary—no heavy sidecar process parsing your vault.',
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
        d: 'Arrange custom shapes, grouped cards, and orthogonal arrows inside plain-text .canvas files right next to your notes.',
      },
      {
        k: '02 / KNOWLEDGE GRAPH',
        t: '2D canvas & 3D WebGL views',
        d: 'Inspect cross-linked research clusters with persistent node positions that stay anchored every time you reopen a vault.',
      },
      {
        k: '03 / SPLIT WORKFLOWS',
        t: 'Side-by-side writing and thinking',
        d: 'Pair a diagram, a CodeMirror 6 editor, Brinsharp AI, and the embedded browser across resizable columns.',
      },
    ],
  },
  terminal: {
    tab: 'Terminal & AI',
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
        d: 'Run Git Bash, PowerShell, Zsh, vim, ssh, or Python inside Brinsharp—active jobs keep running when you hide chrome.',
      },
      {
        k: '02 / HUMAN-IN-THE-LOOP AI',
        t: 'Approve / Reject inline diffs',
        d: 'Work offline with Ollama or connect DeepSeek, OpenAI, or Claude with inline diff cards and multi-file Undo.',
      },
      {
        k: '03 / EXPORT FIDELITY',
        t: '18 themes & 6 export formats',
        d: 'Switch between 14 dark and 4 light studio themes and export to HTML, Markdown, TXT, PDF with TOC, Word (.doc), or ZIP.',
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
      className="border-t border-[var(--line)] bg-[var(--page)] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[var(--signal)]">
              02 / NATIVE ARCHITECTURE
            </p>
            <h2 className="text-balance mt-3 font-display text-[clamp(2.2rem,4.4vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--text)]">
              Built around plain files and Rust.
            </h2>
          </div>

          <div className="inline-flex w-fit items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
            {(Object.keys(STAGE_CONTENT) as StageMode[]).map((mode) => {
              const active = stageMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStageMode(mode)}
                  className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--text)] text-[var(--page)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {STAGE_CONTENT[mode].tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-10">
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 1120 200"
              className="h-auto w-full min-w-[680px]"
              fill="none"
              role="img"
              aria-label={`${currentStage.tab} architecture diagram`}
            >
              <rect x="24" y="36" width="260" height="128" rx="16" fill="var(--page)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="52" y="70" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600" letterSpacing="1.2">
                {currentStage.leftKicker}
              </text>
              <text x="52" y="108" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="22" fontWeight="700">
                {currentStage.leftTitle}
              </text>
              <text x="52" y="136" fill="var(--muted)" fontFamily="JetBrains Mono, monospace" fontSize="11.5">
                {currentStage.leftSub}
              </text>

              <rect x="430" y="52" width="260" height="96" rx="16" fill="var(--soft)" stroke="var(--text)" strokeWidth="1.5" strokeDasharray="6 6" />
              <text x="560" y="88" textAnchor="middle" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="10.5" fontWeight="700" letterSpacing="1.2">
                {currentStage.midKicker}
              </text>
              <text x="560" y="118" textAnchor="middle" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="18" fontWeight="700">
                {currentStage.midTitle}
              </text>

              <path d="M 284 100 L 430 100 M 690 100 L 836 100" stroke="var(--text)" strokeWidth="2" />
              <circle r="5.5" fill="var(--signal)">
                <animateMotion dur="2.8s" repeatCount="indefinite" path="M 284 100 L 836 100" />
              </circle>

              <rect x="836" y="36" width="260" height="128" rx="16" fill="var(--page)" stroke="var(--line-strong)" strokeWidth="1.5" />
              <text x="864" y="70" fill="var(--signal)" fontFamily="JetBrains Mono, monospace" fontSize="11" fontWeight="600" letterSpacing="1.2">
                {currentStage.rightKicker}
              </text>
              <text x="864" y="108" fill="var(--text)" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="22" fontWeight="700">
                {currentStage.rightTitle}
              </text>
              <text x="864" y="136" fill="var(--muted)" fontFamily="JetBrains Mono, monospace" fontSize="11.5">
                {currentStage.rightSub}
              </text>
            </svg>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-[var(--line)] pt-8 md:grid-cols-3">
            {currentStage.pillars.map((p) => (
              <div key={p.k}>
                <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-[var(--signal)]">
                  {p.k}
                </p>
                <h3 className="mt-2 font-display text-[17px] font-semibold text-[var(--text)]">
                  {p.t}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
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
