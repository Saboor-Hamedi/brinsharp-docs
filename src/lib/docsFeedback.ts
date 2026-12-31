import {
  doc,
  getDoc,
  increment,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import type { DocFeedback } from '../types/docs';
import { invalidateDocsCache } from './docsCache';
import {
  OperationType,
  auth,
  db,
  formatFirebaseQuotaMessage,
  handleFirestoreError,
} from './firebase';

export async function fetchUserFeedbackVote(postId: string): Promise<boolean | null> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified) return null;
  try {
    const snap = await getDoc(doc(db, 'docFeedback', postId, 'votes', uid));
    if (!snap.exists()) return null;
    return Boolean(snap.data().helpful);
  } catch {
    return null;
  }
}

export async function writeAtomicFeedbackVote(
  postId: string,
  helpful: boolean
): Promise<{
  ok: boolean;
  data?: { feedback: DocFeedback; alreadyVoted?: boolean };
  error?: string;
}> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return { ok: false, error: 'Please sign in to submit feedback.' };
  }
  if (!fbUser.emailVerified) {
    return { ok: false, error: 'Please verify your email address before voting.' };
  }
  const uid = fbUser.uid;
  const path = `docFeedback/${postId}`;
  const aggRef = doc(db, 'docFeedback', postId);
  const voteRef = doc(db, 'docFeedback', postId, 'votes', uid);

  try {
    const [voteSnap, aggSnap] = await Promise.all([getDoc(voteRef), getDoc(aggRef)]);
    if (voteSnap.exists()) {
      const data = aggSnap.data() ?? {};
      return {
        ok: true,
        data: {
          alreadyVoted: true,
          feedback: {
            helpful: typeof data.helpful === 'number' ? data.helpful : 0,
            notHelpful: typeof data.notHelpful === 'number' ? data.notHelpful : 0,
          },
        },
      };
    }

    const prevHelpful =
      aggSnap.exists() && typeof aggSnap.data()?.helpful === 'number'
        ? (aggSnap.data()!.helpful as number)
        : 0;
    const prevNotHelpful =
      aggSnap.exists() && typeof aggSnap.data()?.notHelpful === 'number'
        ? (aggSnap.data()!.notHelpful as number)
        : 0;

    const batch = writeBatch(db);
    batch.set(voteRef, {
      uid,
      postId,
      helpful,
      createdAt: serverTimestamp(),
    });
    if (!aggSnap.exists()) {
      batch.set(aggRef, {
        postId,
        helpful: helpful ? 1 : 0,
        notHelpful: helpful ? 0 : 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(aggRef, {
        [helpful ? 'helpful' : 'notHelpful']: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    invalidateDocsCache();

    return {
      ok: true,
      data: {
        feedback: {
          helpful: prevHelpful + (helpful ? 1 : 0),
          notHelpful: prevNotHelpful + (helpful ? 0 : 1),
        },
      },
    };
  } catch (error) {
    const quotaMsg = formatFirebaseQuotaMessage(error);
    if (quotaMsg) return { ok: false, error: quotaMsg };
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission-denied')) {
      return { ok: false, error: 'You have already submitted feedback for this article.' };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
