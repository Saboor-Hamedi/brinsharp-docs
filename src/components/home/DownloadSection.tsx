import { useMemo } from 'react';
import { ArrowUpRight, Check, Copy, Download } from 'lucide-react';
import {
  DetectedOs,
  LatestReleaseInfo,
  formatBytes,
} from '../../lib/releases';
import { detectedOsToPlatform, trackAppDownload } from '../../lib/downloads';
import type { DownloadPlatformId } from '../../types/docs';

export function OsIcon({ os, className }: { os: DetectedOs; className?: string }) {
  if (os === 'mac') {
    return (
      <svg viewBox="0 0 814 1000" fill="currentColor" className={className} aria-hidden="true">
        <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
      </svg>
    );
  }
  if (os === 'win') {
    return (
      <svg viewBox="0 0 88 88" fill="currentColor" className={className} aria-hidden="true">
        <path d="m0 12.402 35.687-4.86.016 34.423-35.67.203zm35.67 33.529.028 34.453L.028 75.48.026 45.7zm4.326-39.025L87.314 0v41.527l-47.318.376zm47.329 39.349-.011 41.34-47.318-6.678-.066-34.739z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden="true">
      <path d="M4 17l6-6-6-6M12 19h8" />
    </svg>
  );
}

interface DownloadSectionProps {
  release: LatestReleaseInfo;
  detectedOs: DetectedOs;
  license: string;
  heroDownloadUrl: string;
  primaryDownloadText: string;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  onReadDocs: (postId: string) => void;
}

export function DownloadSection({
  release,
  detectedOs,
  license,
  heroDownloadUrl,
  primaryDownloadText,
  copiedKey,
  onCopy,
  onReadDocs,
}: DownloadSectionProps) {
  const downloadPackages = useMemo(
    () => [
      {
        platformId: 'macos_dmg' as DownloadPlatformId,
        os: 'mac' as DetectedOs,
        platform: 'macOS Universal',
        subtitle: 'Apple Silicon & Intel',
        file: 'Lumina-macos-universal.dmg',
        url: release.assets.macDmg,
        size: formatBytes(release.sizes.macDmg),
        helperLabel: 'If Gatekeeper blocks first open:',
        helperCmd: 'xattr -cr /Applications/Lumina.app',
      },
      {
        platformId: 'windows_exe' as DownloadPlatformId,
        secondaryPlatformId: 'windows_msi' as DownloadPlatformId,
        os: 'win' as DetectedOs,
        platform: 'Windows (x64)',
        subtitle: release.assets.winMsi ? 'Setup (.exe) or MSI below' : 'Setup installer (.exe)',
        file: 'Lumina-windows-x64-setup.exe',
        url: release.assets.winExe,
        size: formatBytes(release.sizes.winExe),
        secondaryUrl: release.assets.winMsi,
        secondaryLabel: 'Download .msi',
        helperLabel: 'SmartScreen prompt:',
        helperCmd: 'More info → Run anyway',
      },
      {
        platformId: 'linux_appimage' as DownloadPlatformId,
        os: 'linux' as DetectedOs,
        platform: 'Linux AppImage',
        subtitle: 'Portable amd64 binary',
        file: 'Lumina-linux-amd64.AppImage',
        url: release.assets.linuxAppImage,
        size: formatBytes(release.sizes.linuxAppImage),
        helperLabel: 'Grant execute permission:',
        helperCmd: 'chmod +x Lumina-linux-amd64.AppImage',
      },
      {
        platformId: 'linux_deb' as DownloadPlatformId,
        os: 'linux' as DetectedOs,
        platform: 'Debian / Ubuntu',
        subtitle: 'Native .deb package',
        file: 'Lumina-linux-amd64.deb',
        url: release.assets.linuxDeb,
        size: formatBytes(release.sizes.linuxDeb),
        helperLabel: 'Install with apt:',
        helperCmd: 'sudo apt install ./Lumina-linux-amd64.deb',
      },
    ],
    [release]
  );

  const releaseDateText = useMemo(() => {
    if (!release.publishedAt) return null;
    try {
      return new Date(release.publishedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return null;
    }
  }, [release.publishedAt]);

  return (
    <section
      id="download"
      className="closing-glow border-t border-[var(--line)] py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[780px] text-center">
          <p className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[var(--signal)]">
            LATEST RELEASE · {release.tagName}
            {releaseDateText ? ` · ${releaseDateText.toUpperCase()}` : ''} · {license}
          </p>
          <h2 className="mt-4 font-display text-[clamp(2.9rem,6.5vw,5.4rem)] font-bold leading-[1.02] tracking-[-0.045em] text-[var(--text)]">
            Install Brinsharp.
          </h2>
          <p className="text-balance mx-auto mt-5 max-w-[50ch] text-[17px] leading-relaxed text-[var(--muted)]">
            Every button below links directly to the latest published installer on GitHub Releases and automatically follows new tags.
          </p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-2.5 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <a
              href={heroDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackAppDownload({
                  platform: detectedOsToPlatform(detectedOs),
                  version: release.tagName,
                  source: 'section_primary',
                })
              }
              className="inline-flex h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl bg-[var(--signal)] px-7 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[var(--signal-hot)] sm:h-auto sm:rounded-full sm:py-3.5"
            >
              <OsIcon os={detectedOs} className="h-4 w-4 shrink-0" />
              <span>{primaryDownloadText}</span>
            </a>
            <a
              href={release.assets.checksums}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-6 text-[13.5px] font-medium text-[var(--text)] transition-colors hover:border-[var(--signal)] hover:text-[var(--signal)] sm:h-auto sm:rounded-full sm:py-3.5 sm:text-[14px]"
            >
              <span>SHA256SUMS.txt</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </a>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {downloadPackages.map((pkg) => {
            const isDetected = pkg.os === detectedOs && pkg.platform !== 'Debian / Ubuntu';
            return (
              <div
                key={pkg.file}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
                  isDetected
                    ? 'border-[var(--signal)]/55 bg-[var(--surface)]'
                    : 'border-[var(--line)] bg-[var(--surface)]/85 hover:border-[var(--line-strong)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <OsIcon os={pkg.os} className="h-5 w-5 text-[var(--text)]" />
                    <span className="font-mono text-[10.5px] font-semibold text-[var(--signal)]">
                      {isDetected ? `Detected · ${release.tagName}` : pkg.size ?? release.tagName}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-[17px] font-semibold text-[var(--text)]">
                    {pkg.platform}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--muted)]">{pkg.subtitle}</p>
                  <p className="mt-3 truncate font-mono text-[11px] text-[var(--subtle)]">
                    {pkg.file}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-[var(--line)] pt-4">
                  <div>
                    <p className="text-[11px] text-[var(--subtle)]">{pkg.helperLabel}</p>
                    <button
                      type="button"
                      onClick={() => onCopy(pkg.file, pkg.helperCmd)}
                      className="mt-1 flex w-full items-center justify-between gap-2 rounded-md border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1.5 text-left font-mono text-[10.5px] text-[var(--muted)] transition-colors hover:border-[var(--signal)] hover:text-[var(--text)]"
                    >
                      <span className="truncate">{pkg.helperCmd}</span>
                      {copiedKey === pkg.file ? (
                        <Check className="h-3 w-3 shrink-0 text-[var(--jade)]" />
                      ) : (
                        <Copy className="h-3 w-3 shrink-0" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-col gap-2">
                    <a
                      href={pkg.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackAppDownload({
                          platform: pkg.platformId,
                          fileName: pkg.file,
                          version: release.tagName,
                          source: 'card',
                        })
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--text)] px-4 py-2 text-xs font-semibold text-[var(--page)] transition-colors hover:bg-[var(--signal)] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download {release.tagName}</span>
                    </a>
                    {pkg.secondaryUrl && (
                      <a
                        href={pkg.secondaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackAppDownload({
                            platform: pkg.secondaryPlatformId ?? 'windows_msi',
                            version: release.tagName,
                            source: 'card_secondary',
                          })
                        }
                        className="text-center font-mono text-[11px] text-[var(--muted)] underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--signal)]"
                      >
                        {pkg.secondaryLabel}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-[12.5px] text-[var(--subtle)]">
          <a
            href={release.releaseUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:decoration-[var(--signal)]"
          >
            Release notes for {release.tagName} ↗
          </a>
          <button
            type="button"
            onClick={() => onReadDocs('post-installation')}
            className="underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:decoration-[var(--signal)]"
          >
            Build from source guide &rarr;
          </button>
          <button
            type="button"
            onClick={() => onReadDocs('post-release-draft')}
            className="underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:text-[var(--text)] hover:decoration-[var(--signal)]"
          >
            Checksum verification &rarr;
          </button>
        </div>
      </div>
    </section>
  );
}
