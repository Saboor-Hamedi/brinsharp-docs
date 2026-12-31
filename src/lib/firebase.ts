import { initializeApp } from 'firebase/app';
import { ReCaptchaV3Provider, initializeAppCheck } from 'firebase/app-check';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { logClientError } from './errorLog';

export const firebaseApp = initializeApp(firebaseConfig);

// Optional Firebase App Check: activated only when VITE_RECAPTCHA_SITE_KEY is configured.
const appCheckSiteKey = (import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim();
if (appCheckSiteKey && typeof window !== 'undefined') {
  try {
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    logClientError('firebase.appCheck', err);
  }
}

// Explicit database ID is required for Enterprise / non-default Firestore instances.
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
// getAuth() configures durable IndexedDB persistence (with localStorage fallback) synchronously.
export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();

export function createGoogleProvider(options?: {
  loginHint?: string;
  forceAccountPicker?: boolean;
}): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  const params: Record<string, string> = {};
  if (options?.forceAccountPicker) {
    params.prompt = 'select_account';
  }
  if (options?.loginHint) {
    params.login_hint = options.loginHint;
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const GOOGLE_OAUTH_CLIENT_ID = firebaseConfig.oAuthClientId || '';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'saboorhamedi49@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  logClientError(`firestore.${operationType}`, errInfo.error, path ?? undefined);
  throw new Error(JSON.stringify(errInfo));
}

export function formatFirebaseQuotaMessage(error: unknown): string | null {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('Quota exceeded') || msg.includes('resource-exhausted')) {
    if (msg.includes('Free daily')) {
      return `Daily free Firestore quota reached (resets midnight Pacific). Manage billing at https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIREBASE_DATABASE_ID}/data?openUpgradeDialog=true`;
    }
    return 'Daily free Firestore quota reached. Quota resets at midnight Pacific.';
  }
  if (/rate\s+exceeded|too\s+many\s+requests|429/i.test(msg)) {
    return 'Rate limit hit temporarily. Please wait about 60 seconds and try again.';
  }
  return null;
}

export function formatFirestoreLoadMessage(error: unknown): string {
  const quota = formatFirebaseQuotaMessage(error);
  if (quota) return quota;
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
    return 'Firestore permissions blocked this request. Check deployed security rules and sign-in status.';
  }
  if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('network')) {
    return 'Unable to reach Firestore right now. Showing cached content until you reconnect.';
  }
  return 'Could not load the latest documentation from Firestore. Showing available fallback content.';
}
