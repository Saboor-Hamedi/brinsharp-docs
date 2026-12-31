import type { Firestore } from 'firebase/firestore';
import {
  syncGitHubBrainToFirestore,
  type GitHubBrainSyncResult,
} from './githubBrainSync';

export type { GitHubBrainSyncResult };

/**
 * Syncs live documentation directly from GitHub `Saboor-Hamedi/lumina/tree/master/brain`
 * into Cloud Firestore and removes stale documents no longer present in `brain/`.
 */
export async function writeStarterCatalog(
  db: Firestore,
  uid: string,
  adminName: string,
  onProgress?: (msg: string) => void
): Promise<{ ok: true; result: GitHubBrainSyncResult } | { ok: false; error: string }> {
  return syncGitHubBrainToFirestore(db, uid, adminName, onProgress);
}
