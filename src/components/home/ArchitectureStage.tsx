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
    tab: 'Notes',
    shortTab: 'Notes',
    leftKicker: 'WRITE',
    leftTitle: 'Your Notes',
    leftSub: 'Saved on your computer',
    midKicker: 'POWERED BY',
    midTitle: 'Brinsharp',
    rightKicker: 'RESULT',
    rightTitle: 'Always Yours',
    rightSub: 'Fast & works offline',
    pillars: [
      {
        k: '01 / FAST',
        t: 'Instant search everywhere',
        d: 'Find any note, idea, or snippet in a split second — even in big folders.',
      },
      {
        k: '02 / PRIVATE',
        t: 'No cloud required',
        d: 'Your notes stay in simple files on your own device with zero tracking.',
      },
      {
        k: '03 / PORTABLE',
        t: 'Export anytime',
        d: 'Share your work cleanly as PDF, HTML, Word, Markdown, or a ZIP backup.',
      },
    ],
  },
  canvas: {
    tab: 'Visual Boards',
    shortTab: 'Boards',
    leftKicker: 'THINK',
    leftTitle: 'Your Ideas',
    leftSub: 'Cards, shapes & arrows',
    midKicker: 'ORGANIZE',
    midTitle: 'Visual Boards',
    rightKicker: 'CONNECT',
    rightTitle: 'Big Picture',
    rightSub: 'Linked notes & graphs',
    pillars: [
      {
        k: '01 / SKETCH',
        t: 'Infinite freeform canvas',
        d: 'Map out plans, diagrams, and brainstorms right next to your written notes.',
      },
      {
        k: '02 / CONNECT',
        t: 'See how ideas link up',
        d: 'Explore connected topics visually so nothing important gets lost.',
      },
      {
        k: '03 / MULTITASK',
        t: 'Side-by-side splits',
        d: 'Keep a board, a note, and a reference open together in one clean window.',
      },
    ],
  },
  terminal: {
    tab: 'Smart AI',
    shortTab: 'AI',
    leftKicker: 'ASK',
    leftTitle: 'Your Prompt',
    leftSub: 'Offline or cloud AI',
    midKicker: 'SAFETY',
    midTitle: 'You Review',
    rightKicker: 'APPLY',
    rightTitle: 'Safe Changes',
    rightSub: 'Easy one-click undo',
    pillars: [
      {
        k: '01 / FLEXIBLE',
        t: 'Offline or your own key',
        d: 'Keep everything private with local AI, or connect the model you already use.',
      },
      {
        k: '02 / SAFE',
        t: 'Approve before saving',
        d: 'Every suggested edit shows up clearly so you decide what to keep.',
      },
      {
        k: '03 / HANDY',
        t: 'Built-in command line',
        d: 'Run quick commands or scripts without leaving your workspace.',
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
              02 / WHAT YOU GET
            </p>
            <h2 className="text-balance mt-2.5 font-display text-[clamp(1.85rem,4.4vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--text)]">
              Everything you need in one place.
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
