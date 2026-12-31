import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  DocFeedback,
  DocFeedbackSuggestion,
  DocPost,
  FeedbackSuggestionStatus,
} from '../types/docs';
import { invalidateDocsCache } from './docsCache';
import { cleanText, makeClientId, slugifyId, toIso } from './docsHelpers';
import {
  OperationType,
  auth,
  db,
  formatFirebaseQuotaMessage,
  handleFirestoreError,
} from './firebase';

const VALID_SUGGESTION_STATUSES = new Set<FeedbackSuggestionStatus>([
  'open',
  'resolved',
  'dismissed',
]);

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
  helpful: boolean,
  options?: {
    suggestion?: string;
    post?: Pick<DocPost, 'id' | 'title' | 'slug' | 'categoryId'>;
    authorName?: string;
  }
): Promise<{
  ok: boolean;
  data?: { feedback: DocFeedback; alreadyVoted?: boolean; suggestionSaved?: boolean };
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

  const trimmedSuggestion = !helpful ? (options?.suggestion ?? '').trim().slice(0, 1000) : '';
  if (!helpful && trimmedSuggestion && trimmedSuggestion.length < 3) {
    return { ok: false, error: 'Please write at least 3 characters for your suggestion.' };
  }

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

    let suggestionSaved = false;
    if (trimmedSuggestion.length >= 3 && options?.post) {
      const sugId = makeClientId('sug');
      const sugRef = doc(db, 'feedbackSuggestions', sugId);
      batch.set(sugRef, {
        id: sugId,
        postId: options.post.id,
        postTitle: cleanText(options.post.title, 140) || 'Untitled',
        postSlug: slugifyId(options.post.slug || options.post.title).slice(0, 96),
        categoryId: options.post.categoryId.slice(0, 64),
        authorUid: uid,
        authorName: cleanText(options.authorName || fbUser.displayName || 'Reader', 60) || 'Reader',
        suggestion: trimmedSuggestion,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      suggestionSaved = true;
    }

    await batch.commit();
    invalidateDocsCache();

    return {
      ok: true,
      data: {
        suggestionSaved,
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

export async function listFeedbackSuggestions(): Promise<{
  ok: boolean;
  data?: { suggestions: DocFeedbackSuggestion[] };
  error?: string;
}> {
  const path = 'feedbackSuggestions';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
    );
    const suggestions: DocFeedbackSuggestion[] = snap.docs.map((d) => {
      const data = d.data();
      const rawStatus = data.status as FeedbackSuggestionStatus;
      return {
        id: d.id,
        postId: typeof data.postId === 'string' ? data.postId : '',
        postTitle: typeof data.postTitle === 'string' ? data.postTitle : 'Untitled',
        postSlug: typeof data.postSlug === 'string' ? data.postSlug : '',
        categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'general',
        authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
        authorName: typeof data.authorName === 'string' ? data.authorName : 'Reader',
        suggestion: typeof data.suggestion === 'string' ? data.suggestion : '',
        status: VALID_SUGGESTION_STATUSES.has(rawStatus) ? rawStatus : 'open',
        createdAt: toIso(data.createdAt),
      };
    });
    return { ok: true, data: { suggestions } };
  } catch (error) {
    const quotaMsg = formatFirebaseQuotaMessage(error);
    if (quotaMsg) return { ok: false, error: quotaMsg };
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateFeedbackSuggestionStatus(
  id: string,
  status: FeedbackSuggestionStatus
): Promise<{ ok: boolean; error?: string }> {
  if (!VALID_SUGGESTION_STATUSES.has(status)) {
    return { ok: false, error: 'Invalid suggestion status.' };
  }
  const path = `feedbackSuggestions/${id}`;
  try {
    await updateDoc(doc(db, 'feedbackSuggestions', id), { status });
    return { ok: true };
  } catch (error) {
    const quotaMsg = formatFirebaseQuotaMessage(error);
    if (quotaMsg) return { ok: false, error: quotaMsg };
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFeedbackSuggestion(id: string): Promise<{ ok: boolean; error?: string }> {
  const path = `feedbackSuggestions/${id}`;
  try {
    await deleteDoc(doc(db, 'feedbackSuggestions', id));
    return { ok: true };
  } catch (error) {
    const quotaMsg = formatFirebaseQuotaMessage(error);
    if (quotaMsg) return { ok: false, error: quotaMsg };
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
