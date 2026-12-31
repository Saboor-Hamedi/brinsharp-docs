import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy } from 'lucide-react';
import { computeReadTime } from '../lib/exporters';
import {
  DEFAULT_LATEST_RELEASE,
  DetectedOs,
  LatestReleaseInfo,
  fetchLatestLuminaRelease,
  getPrimaryAssetUrl,
} from '../lib/releases';
import { detectedOsToPlatform, trackAppDownload } from '../lib/downloads';
import { useCopyFeedback } from '../hooks/useCopyFeedback';
import { COVER_WALLPAPERS, DEFAULT_APP_BACKDROP } from '../data/luminaWallpapers';
import { DocCategory, DocPost, SiteConfig, ThemeMode } from '../types/docs';
import { KineticHeroCanvas } from './KineticHeroCanvas';
import { LuminaWorkspacePreview } from './LuminaWorkspacePreview';
import { ArchitectureStage } from './home/ArchitectureStage';
import { DownloadSection, OsIcon } from './home/DownloadSection';

interface HomeViewProps {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  theme: ThemeMode;
  isAdmin: boolean;
  onReadDocs: (postId?: string) => void;
  onOpenAdmin: () => void;
  onOpenSearch: () => void;
}

export const HomeView = memo(function HomeView({
  posts,
  categories,
  config,
  theme,
  isAdmin,
  onReadDocs,
  onOpenAdmin,
}: HomeViewProps) {
  const [detectedOs, setDetectedOs] = useState<DetectedOs>('mac');
  const { copiedKey, copyText: handleCopy } = useCopyFeedback(1800);
  const [release, setRelease] = useState<LatestReleaseInfo>(DEFAULT_LATEST_RELEASE);
  const [activeBackdropId, setActiveBackdropId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('lumina-preview-backdrop');
      if (raw) {
        const parsed = JSON.parse(raw) as { presetId?: string };
        if (parsed.presetId && COVER_WALLPAPERS.some((w) => w.id === parsed.presetId)) {
          return parsed.presetId;
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_APP_BACKDROP.presetId;
  });
  const [requestedBackdrop, setRequestedBackdrop] = useState<{ id?: string; key: number }>({
    id: undefined,
    key: 0,
  });

  const handleSelectWallpaper = (presetId: string) => {
    setActiveBackdropId(presetId);
    setRequestedBackdrop((prev) => ({ id: presetId, key: prev.key + 1 }));
  };

  useEffect(() => {
    const ua = (navigator.userAgent || '').toLowerCase();
    if (ua.includes('win')) setDetectedOs('win');
    else if (ua.includes('linux') && !ua.includes('android')) setDetectedOs('linux');
    else setDetectedOs('mac');
  }, []);

  useEffect(() => {
    let active = true;
    fetchLatestLuminaRelease(config.repoUrl).then((info) => {
      if (active) setRelease(info);
    });
    return () => {
      active = false;
    };
  }, [config.repoUrl]);

  useEffect(() => {
    const scrollToHash = () => {
      const rawHash = window.location.hash.replace(/^#/, '');
      if (!rawHash) return;
      try {
        document
          .getElementById(decodeURIComponent(rawHash))
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch {
        // ignore malformed hash fragment
      }
    };
    const timer = window.setTimeout(scrollToHash, 60);
    window.addEventListener('hashchange', scrollToHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', scrollToHash);
    };
  }, []);

  const publishedPosts = useMemo(
    () => posts.filter((p) => p.status === 'published').sort((a, b) => a.order - b.order),
    [posts]
  );

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const publishedRows = useMemo(
    () =>
      publishedPosts.map((post) => ({
        post,
        catName: catMap.get(post.categoryId) ?? 'General',
        readTime: computeReadTime(post.content),
      })),
    [publishedPosts, catMap]
  );

  const heroDownloadUrl = getPrimaryAssetUrl(release, detectedOs);
  const primaryDownloadText =
    detectedOs === 'win'
      ? `Download ${release.tagName} for Windows`
      : detectedOs === 'linux'
      ? `Download ${release.tagName} for Linux`
      : `Download ${release.tagName} for macOS`;

  return (
    <div className="bg-[var(--page)] text-[var(--text)]">
      {/* ==================== ACT I: FULL-VIEWPORT KINETIC HERO ==================== */}
      <section className="relative flex min-h-[calc(100svh-68px)] flex-col justify-between overflow-hidden bg-[var(--page)]">
        <KineticHeroCanvas theme={theme} />
        <div className="hero-vignette pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" />

        <div className="relative z-[3] flex flex-1 items-center py-16 lg:py-24">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-12">
            <div className="max-w-[820px]">
              <p className="mb-7 font-mono text-[12px] font-medium tracking-[0.08em] text-[var(--muted)]">
                LOCAL-FIRST DESKTOP STUDIO · TAURI 2.0 &amp; RUST · {release.tagName} · {config.license}
              </p>

              <h1 className="text-balance font-display text-[clamp(3.1rem,7.2vw,6.25rem)] font-bold leading-[0.98] tracking-[-0.045em] text-[var(--text)]">
                Plain files,
                <br />
                <span className="text-[var(--signal)]">spatial clarity.</span>
              </h1>

              <p className="mt-7 max-w-[54ch] text-[clamp(1.05rem,1.45vw,1.22rem)] leading-[1.65] text-[var(--muted)]">
                Brinsharp brings CodeMirror 6 notes, infinite .canvas whiteboards, a real ConPTY/PTY terminal, and optional offline AI into one calm desktop window—stored directly on your disk.
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-3.5">
                <a
                  href={heroDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackAppDownload({
                      platform: detectedOsToPlatform(detectedOs),
                      version: release.tagName,
                      source: 'hero',
                    })
                  }
                  className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-full bg-[var(--signal)] px-6 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[var(--signal-hot)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--page)]"
                >
                  <OsIcon os={detectedOs} className="h-4 w-4" />
                  <span>{primaryDownloadText}</span>
                </a>

                <a
                  href="#try-brinsharp"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[var(--line-strong)] bg-[var(--surface)]/85 px-6 py-3 text-[14px] font-medium text-[var(--text)] backdrop-blur-sm transition-colors hover:border-[var(--signal)] hover:text-[var(--signal)]"
                >
                  <span>Try Live Interface</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href={config.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-3 text-[14px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                >
                  <span>GitHub</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 font-mono text-[12.5px] text-[var(--subtle)]">
                <span>
                  Direct {release.tagName} installer ·{' '}
                  <a
                    href="#download"
                    className="underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--text)]"
                  >
                    All platforms
                  </a>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('clone', 'git clone https://github.com/Saboor-Hamedi/lumina.git')
                  }
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1 text-[var(--muted)] transition-colors hover:border-[var(--signal)] hover:text-[var(--signal-hot)]"
                >
                  <span>$ git clone Saboor-Hamedi/lumina</span>
                  {copiedKey === 'clone' ? (
                    <Check className="h-3.5 w-3.5 text-[var(--jade)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Spec Ribbon */}
        <div className="relative z-[3] border-t border-[var(--line)] bg-[var(--surface)]/75 backdrop-blur-md">
          <div className="mx-auto grid max-w-[1320px] grid-cols-2 divide-y divide-[var(--line)] px-5 sm:px-8 md:grid-cols-4 md:divide-x md:divide-y-0 lg:px-12">
            {[
              { k: 'LATEST RELEASE', v: release.tagName },
              { k: 'LANGUAGES', v: '28 Locales · RTL' },
              { k: 'STUDIO THEMES', v: '14 Dark · 4 Light' },
              { k: 'EXPORTS', v: 'HTML · MD · PDF · DOC · ZIP' },
            ].map((spec, idx) => (
              <div
                key={spec.k}
                className={`flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between md:py-5 ${
                  idx === 0 ? 'md:pr-6' : idx === 3 ? 'md:pl-6' : 'md:px-6'
                } ${idx % 2 === 0 ? 'pr-4' : 'pl-4'}`}
              >
                <span className="font-mono text-[11px] tracking-[0.09em] text-[var(--subtle)]">
                  {spec.k}
                </span>
                <span className="tabular-nums font-mono text-[13.5px] font-semibold text-[var(--text)]">
                  {spec.v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== ACT II: INTERACTIVE BRINSHARP INTERFACE ==================== */}
      <section
        id="try-brinsharp"
        className="scroll-mt-[72px] border-t border-[var(--line)] bg-[var(--gallery)] py-20 lg:py-28"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[var(--signal)]">
                01 / TRY THE INTERFACE
              </p>
              <h2 className="text-balance mt-3 font-display text-[clamp(2.2rem,4.4vw,3.75rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--text)]">
                Feel Brinsharp before you install.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Swap studio <strong>Backdrop</strong> frames, add or reposition <strong>Meta Background</strong> note covers, pick any of the <strong>18 themes</strong>, open the <strong>Local Graph</strong>, or switch across 28 RTL-ready languages.
            </p>
          </div>

          <div className="mt-10">
            <LuminaWorkspacePreview
              latestTag={release.tagName}
              backdropPresetId={requestedBackdrop.id}
              backdropSyncKey={requestedBackdrop.key}
              onBackdropPresetChange={setActiveBackdropId}
            />
          </div>

          <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/80 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <p className="font-mono text-[11px] font-semibold tracking-[0.1em] text-[var(--signal)]">
                  STUDIO WALLPAPERS
                </p>
                <span className="text-xs text-[var(--muted)]">
                  {COVER_WALLPAPERS.length} bundled backgrounds for App Backdrop &amp; Note Covers
                </span>
              </div>
              <span className="font-mono text-[11px] text-[var(--subtle)]">
                Active: {COVER_WALLPAPERS.find((w) => w.id === activeBackdropId)?.label ?? 'Emerald Mist'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
              {COVER_WALLPAPERS.map((wp) => {
                const isActive = activeBackdropId === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handleSelectWallpaper(wp.id)}
                    aria-pressed={isActive}
                    title={`Apply ${wp.label} backdrop`}
                    className={`group relative aspect-[16/10] overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] ${
                      isActive
                        ? 'border-[var(--signal)] ring-2 ring-[var(--signal)]/35'
                        : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                    }`}
                  >
                    <img
                      src={wp.value}
                      alt={wp.label}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <span className="pointer-events-none absolute inset-x-1.5 bottom-1 truncate text-[10px] font-medium text-white/95 drop-shadow-sm">
                      {wp.label}
                    </span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--signal)] text-white shadow-sm"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== ACT III: NATIVE ARCHITECTURE STAGE ==================== */}
      <ArchitectureStage />

      {/* ==================== ACT IV: LIVE DOCUMENTATION INDEX ==================== */}
      <section
        id="docs-index"
        className="scroll-mt-[72px] border-y border-[var(--line)] bg-[var(--gallery)] py-20 lg:py-28"
      >
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[var(--signal)]">
                03 / DOCUMENTATION
              </p>
              <h2 className="mt-3 font-display text-[clamp(2.1rem,4.2vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[var(--text)]">
                Guides &amp; reference, ready to read.
              </h2>
            </div>

            <div className="flex items-center gap-5 text-sm font-medium">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                >
                  Manage Posts
                </button>
              )}
              <button
                type="button"
                onClick={() => onReadDocs(publishedPosts[0]?.id)}
                className="inline-flex items-center gap-1.5 text-[var(--signal)] transition-colors hover:text-[var(--signal-hot)]"
              >
                <span>Open Docs Reader</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-12 divide-y divide-[var(--line)] border-y border-[var(--line-strong)]">
            {publishedRows.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-[var(--muted)]">
                  No published guides in Firestore yet.
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--signal)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--signal-hot)]"
                  >
                    <span>Sync from GitHub brain/ in Admin</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              publishedRows.map(({ post, catName, readTime }, idx) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onReadDocs(post.id)}
                  className="group grid w-full grid-cols-1 items-baseline gap-2 py-5 text-left transition-colors hover:bg-[var(--surface)]/55 sm:grid-cols-[56px_minmax(0,1fr)_auto] sm:gap-6 sm:px-3"
                >
                  <span className="tabular-nums font-mono text-xs font-semibold text-[var(--signal)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <span className="font-display text-[17px] font-semibold text-[var(--text)] transition-colors group-hover:text-[var(--signal)]">
                      {post.title}
                    </span>
                    <p className="mt-1 truncate text-sm text-[var(--muted)]">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono text-xs text-[var(--subtle)]">
                    <span>
                      {catName} · {readTime} min
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1 group-hover:text-[var(--signal)]" />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ==================== ACT V: ORIGINAL BRINSHARP MANIFESTO ==================== */}
      <section id="principles" className="scroll-mt-[72px] bg-[var(--page)] py-20 lg:py-32">
        <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
          <div>
            <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[var(--signal)]">
              04 / DESIGN PRINCIPLES
            </p>
            <h2 className="text-balance mt-3 font-display text-[clamp(2.2rem,4.6vw,3.9rem)] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--text)]">
              Focused software that
              <br />
              respects your disk.
            </h2>
          </div>

          <div className="mt-12 border-t border-[var(--line-strong)]">
            {[
              {
                num: '01',
                title: 'Your vault is just a folder',
                body: 'No proprietary databases, no cloud lock-in, and no subscription gate. Sync standard .md and .canvas files through Git, iCloud, or Syncthing.',
              },
              {
                num: '02',
                title: 'Islands or Classic, your layout',
                body: 'Drag tabs into vertical or horizontal splits, rearrange icons across both Activity Bars, and keep your cursor steady across Editor, AI, and Browser.',
              },
              {
                num: '03',
                title: 'AI with guardrails and offline control',
                body: 'Run Ollama locally or connect DeepSeek, OpenAI, or Claude with inline Approve / Reject diff cards, multi-file Undo, and per-workspace profiles.',
              },
            ].map((row) => (
              <div
                key={row.num}
                className="grid grid-cols-1 items-baseline gap-4 border-b border-[var(--line)] py-9 transition-colors hover:border-[var(--signal)]/50 md:grid-cols-[110px_5.5fr_5.5fr] md:gap-8 md:py-12"
              >
                <span className="font-mono text-[15px] font-bold tracking-[0.08em] text-[var(--signal)]">
                  {row.num}
                </span>
                <h3 className="font-display text-[clamp(1.65rem,2.9vw,2.4rem)] font-bold leading-[1.12] tracking-[-0.03em] text-[var(--text)]">
                  {row.title}
                </h3>
                <p className="max-w-[44ch] text-[16px] leading-[1.7] text-[var(--muted)]">
                  {row.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== ACT VI: LIVE LATEST DOWNLOAD SECTION ==================== */}
      <DownloadSection
        release={release}
        detectedOs={detectedOs}
        license={config.license}
        heroDownloadUrl={heroDownloadUrl}
        primaryDownloadText={primaryDownloadText}
        copiedKey={copiedKey}
        onCopy={handleCopy}
        onReadDocs={onReadDocs}
      />
    </div>
  );
});
