import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import type {
  DownloadEvent,
  DownloadPlatformId,
  DownloadSource,
  DownloadStat,
} from '../types/docs';
import { logClientError } from './errorLog';
import { auth, db, formatFirestoreLoadMessage } from './firebase';
import type { DetectedOs } from './releases';

export const DOWNLOAD_PLATFORMS: Record<
  DownloadPlatformId,
  { label: string; shortLabel: string; os: DetectedOs; defaultFile: string }
> = {
  macos_dmg: {
    label: 'macOS Universal (.dmg)',
    shortLabel: 'macOS',
    os: 'mac',
    defaultFile: 'Lumina-macos-universal.dmg',
  },
  windows_exe: {
    label: 'Windows Setup (.exe)',
    shortLabel: 'Windows EXE',
    os: 'win',
    defaultFile: 'Lumina-windows-x64-setup.exe',
  },
  windows_msi: {
    label: 'Windows Installer (.msi)',
    shortLabel: 'Windows MSI',
    os: 'win',
    defaultFile: 'Lumina-windows-x64.msi',
  },
  linux_appimage: {
    label: 'Linux AppImage',
    shortLabel: 'Linux AppImage',
    os: 'linux',
    defaultFile: 'Lumina-linux-amd64.AppImage',
  },
  linux_deb: {
    label: 'Debian / Ubuntu (.deb)',
    shortLabel: 'Linux DEB',
    os: 'linux',
    defaultFile: 'Lumina-linux-amd64.deb',
  },
};

export const DOWNLOAD_SOURCE_LABELS: Record<DownloadSource, string> = {
  hero: 'Hero CTA',
  section_primary: 'Download Banner',
  card: 'Platform Card',
  card_secondary: 'Secondary Link',
};

export function detectedOsToPlatform(os: DetectedOs): DownloadPlatformId {
  if (os === 'mac') return 'macos_dmg';
  if (os === 'win') return 'windows_exe';
  return 'linux_appimage';
}

const recentTrackTimestamps = new Map<string, number>();
const TRACK_COOLDOWN_MS = 5000;

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function cleanStr(raw: string, maxLen: number, fallback: string): string {
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Fire-and-forget download counter: atomically increments `appDownloadStats/{platform}`
 * and logs an entry in `appDownloads` for the Admin Dashboard table.
 * Never throws or blocks the user's download.
 */
export function trackAppDownload(input: {
  platform: DownloadPlatformId;
  fileName?: string;
  version?: string;
  source: DownloadSource;
}): void {
  const now = Date.now();
  const last = recentTrackTimestamps.get(input.platform) ?? 0;
  if (now - last < TRACK_COOLDOWN_MS) return;
  recentTrackTimestamps.set(input.platform, now);

  const meta = DOWNLOAD_PLATFORMS[input.platform];
  const fileName = cleanStr(input.fileName ?? meta.defaultFile, 120, meta.defaultFile);
  const version = cleanStr(input.version ?? 'latest', 32, 'latest');

  const currentUser = auth.currentUser;
  const userUid = currentUser?.uid ? currentUser.uid.slice(0, 128) : '';
  const userName = currentUser
    ? cleanStr(currentUser.displayName || currentUser.email?.split('@')[0] || 'Member', 60, 'Member')
    : 'Guest';

  const statRef = doc(db, 'appDownloadStats', input.platform);

  void runTransaction(db, async (tx) => {
    const snap = await tx.get(statRef);
    if (!snap.exists()) {
      tx.set(statRef, {
        platform: input.platform,
        fileName,
        count: 1,
        lastVersion: version,
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = typeof snap.data().count === 'number' ? snap.data().count : 0;
      tx.update(statRef, {
        platform: input.platform,
        fileName,
        count: prev + 1,
        lastVersion: version,
        updatedAt: serverTimestamp(),
      });
    }
  }).catch((err) => {
    logClientError('downloads.incrementStat', err);
  });

  void addDoc(collection(db, 'appDownloads'), {
    platform: input.platform,
    fileName,
    version,
    source: input.source,
    userUid,
    userName,
    createdAt: serverTimestamp(),
  }).catch((err) => {
    logClientError('downloads.logEvent', err);
  });
}

export async function fetchDownloadAnalytics(): Promise<{
  ok: boolean;
  data?: { stats: DownloadStat[]; events: DownloadEvent[] };
  error?: string;
}> {
  try {
    const [statsSnap, eventsSnap] = await Promise.all([
      getDocs(query(collection(db, 'appDownloadStats'), limit(20))),
      getDocs(query(collection(db, 'appDownloads'), orderBy('createdAt', 'desc'), limit(250))),
    ]);

    const stats: DownloadStat[] = statsSnap.docs.map((d) => {
      const raw = d.data();
      const platform = (raw.platform ?? d.id) as DownloadPlatformId;
      return {
        platform,
        fileName: String(raw.fileName ?? DOWNLOAD_PLATFORMS[platform]?.defaultFile ?? ''),
        count: typeof raw.count === 'number' ? raw.count : 0,
        lastVersion: String(raw.lastVersion ?? 'latest'),
        updatedAt: toIso(raw.updatedAt),
      };
    });

    const events: DownloadEvent[] = eventsSnap.docs.map((d) => {
      const raw = d.data();
      const platform = (raw.platform ?? 'windows_exe') as DownloadPlatformId;
      return {
        id: d.id,
        platform,
        fileName: String(raw.fileName ?? DOWNLOAD_PLATFORMS[platform]?.defaultFile ?? ''),
        version: String(raw.version ?? 'latest'),
        source: (raw.source ?? 'card') as DownloadSource,
        userUid: String(raw.userUid ?? ''),
        userName: String(raw.userName ?? 'Guest'),
        createdAt: toIso(raw.createdAt),
      };
    });

    return { ok: true, data: { stats, events } };
  } catch (err) {
    logClientError('downloads.fetchAnalytics', err);
    return { ok: false, error: formatFirestoreLoadMessage(err) };
  }
}
