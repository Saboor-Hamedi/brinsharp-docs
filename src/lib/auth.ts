import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  ActiveSession,
  AuditCategory,
  AuditEvent,
  AuthStatus,
  SafeUser,
  UserAccessRole,
} from '../types/docs';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  createGoogleProvider,
  db,
  formatFirebaseQuotaMessage,
  handleFirestoreError,
} from './firebase';
import { mapFirebaseAuthError } from './authErrors';
import { logClientError } from './errorLog';
import {
  loadRememberedGoogleAccount,
  saveLastGoogleHint,
  saveLastPasswordProvider,
  type RememberedGoogleAccount,
} from './authHints';
import {
  AVATAR_ACCENTS,
  cleanText,
  getInitials,
  isValidEmail,
  loadGuestBookmarks,
  saveGuestBookmarks,
  toIso,
} from './authUtils';

export { AVATAR_ACCENTS, getInitials, isValidEmail, loadGuestBookmarks, saveGuestBookmarks };
export type { RememberedGoogleAccount };

export interface PasswordRule {
  id: string;
  label: string;
  passed: boolean;
}

export interface PasswordEvaluation {
  score: number;
  label: string;
  valid: boolean;
  rules: PasswordRule[];
}

export interface AuthApiResult<T = SafeUser> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface SessionPayload {
  user: SafeUser;
  bookmarks: string[];
}


/**
 * Firebase Auth + Cloud Firestore AuthClient.
 * Uses Google Sign-In popup (`signInWithPopup`) and enforces admin access strictly
 * from verified email bootstrap or trusted `/admins/{uid}` marker documents.
 */
export class AuthClient {
  #user: SafeUser | null = null;
  #bookmarks: string[] = [];
  #authReady = false;
  #popupInFlight = false;
  #listeners: Set<(user: SafeUser | null, bookmarks: string[], ready: boolean) => void> = new Set();
  #readyPromise: Promise<void>;
  #resolveReady!: () => void;
  #syncInFlight: { uid: string | null; promise: Promise<void> } | null = null;

  constructor() {
    this.#readyPromise = new Promise((resolve) => {
      this.#resolveReady = resolve;
    });
    onAuthStateChanged(auth, (fbUser) => {
      void this.#syncFirebaseUser(fbUser);
    });
  }

  #emit(): void {
    for (const listener of this.#listeners) {
      listener(this.#user, [...this.#bookmarks], this.#authReady);
    }
  }

  async #resolveIsAdmin(fbUser: FirebaseUser): Promise<boolean> {
    if (fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      return true;
    }
    try {
      const marker = await getDoc(doc(db, 'admins', fbUser.uid));
      return marker.exists();
    } catch {
      return false;
    }
  }

  #syncFirebaseUser(fbUser: FirebaseUser | null): Promise<void> {
    const uid = fbUser?.uid ?? null;
    if (this.#syncInFlight && this.#syncInFlight.uid === uid) {
      return this.#syncInFlight.promise;
    }
    const promise = this.#runSyncFirebaseUser(fbUser).finally(() => {
      if (this.#syncInFlight?.promise === promise) {
        this.#syncInFlight = null;
      }
    });
    this.#syncInFlight = { uid, promise };
    return promise;
  }

  async #runSyncFirebaseUser(fbUser: FirebaseUser | null): Promise<void> {
    if (!fbUser || !fbUser.email) {
      this.#user = null;
      this.#bookmarks = loadGuestBookmarks();
      this.#authReady = true;
      this.#resolveReady();
      this.#emit();
      return;
    }

    // Firestore rules require email_verified == true before reading or writing /users/{uid}
    if (!fbUser.emailVerified) {
      this.#user = {
        id: fbUser.uid,
        name: cleanText(fbUser.displayName ?? fbUser.email.split('@')[0], 60, 'Reader'),
        email: fbUser.email,
        role: 'Unverified Email',
        accessRole: 'member',
        bio: '',
        accentColor: AVATAR_ACCENTS[0].value,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      this.#bookmarks = loadGuestBookmarks();
      this.#authReady = true;
      this.#resolveReady();
      this.#emit();
      return;
    }

    const userRef = doc(db, 'users', fbUser.uid);
    const isAdmin = await this.#resolveIsAdmin(fbUser);

    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const displayName = cleanText(fbUser.displayName ?? fbUser.email.split('@')[0], 60, 'Reader');
        const profileData = {
          uid: fbUser.uid,
          name: displayName.length >= 2 ? displayName : 'Reader',
          email: fbUser.email.slice(0, 254),
          role: 'Documentation Reader',
          accessRole: 'member' as const,
          bio: 'Building calm, local-first docs inside Brinsharp.',
          accentColor: AVATAR_ACCENTS[0].value,
          bookmarks: loadGuestBookmarks().slice(0, 200),
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        };
        await setDoc(userRef, profileData);
        const nowIso = new Date().toISOString();
        this.#user = {
          id: fbUser.uid,
          name: profileData.name,
          email: profileData.email,
          role: isAdmin ? 'Workspace Owner' : profileData.role,
          accessRole: isAdmin ? 'admin' : 'member',
          bio: profileData.bio,
          accentColor: profileData.accentColor,
          createdAt: nowIso,
          lastLoginAt: nowIso,
        };
        this.#bookmarks = profileData.bookmarks;
      } else {
        const data = snap.data();
        const storedBookmarks = Array.isArray(data.bookmarks)
          ? data.bookmarks.filter((id): id is string => typeof id === 'string').slice(0, 200)
          : [];
        const effectiveAdmin = isAdmin;
        this.#user = {
          id: fbUser.uid,
          name: typeof data.name === 'string' ? data.name : 'Reader',
          email: typeof data.email === 'string' ? data.email : fbUser.email,
          role: effectiveAdmin ? (typeof data.role === 'string' && data.role !== 'Documentation Reader' ? data.role : 'Workspace Owner') : 'Documentation Reader',
          accessRole: effectiveAdmin ? 'admin' : 'member',
          bio: typeof data.bio === 'string' ? data.bio : '',
          accentColor: typeof data.accentColor === 'string' ? data.accentColor : AVATAR_ACCENTS[0].value,
          createdAt: toIso(data.createdAt),
          lastLoginAt: new Date().toISOString(),
        };
        this.#bookmarks = storedBookmarks;
        void updateDoc(userRef, { lastLoginAt: serverTimestamp() }).catch(() => {
          // non-fatal timestamp refresh
        });
      }
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) console.error(quotaMsg);
      this.#user = {
        id: fbUser.uid,
        name: cleanText(fbUser.displayName ?? fbUser.email.split('@')[0], 60, 'Reader'),
        email: fbUser.email,
        role: isAdmin ? 'Workspace Owner' : 'Documentation Reader',
        accessRole: isAdmin ? 'admin' : 'member',
        bio: '',
        accentColor: AVATAR_ACCENTS[0].value,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      this.#bookmarks = loadGuestBookmarks();
    } finally {
      this.#authReady = true;
      this.#resolveReady();
      this.#emit();
    }
  }

  public async waitForReady(): Promise<void> {
    await this.#readyPromise;
  }

  public isReady(): boolean {
    return this.#authReady;
  }

  public getUser(): SafeUser | null {
    return this.#user;
  }

  public getBookmarks(): string[] {
    return [...this.#bookmarks];
  }

  public isAuthenticated(): boolean {
    return Boolean(auth.currentUser && this.#user);
  }

  public isAdmin(): boolean {
    return this.#user?.accessRole === 'admin';
  }

  public getSessionExpiresAt(): number {
    return Date.now() + 60 * 60 * 1000;
  }

  public getRememberedGoogleAccount(): RememberedGoogleAccount | null {
    return loadRememberedGoogleAccount();
  }

  public getAuthProviderLabel(): string {
    const providerIds = auth.currentUser?.providerData?.map((p) => p.providerId) ?? [];
    if (providerIds.includes('google.com')) return 'Google Sign-In';
    if (providerIds.includes('password')) return 'Email & Password';
    return 'Firebase Auth';
  }

  public subscribe(
    listener: (user: SafeUser | null, bookmarks: string[], ready: boolean) => void
  ): () => void {
    this.#listeners.add(listener);
    if (this.#authReady) {
      listener(this.#user, [...this.#bookmarks], true);
    }
    return () => {
      this.#listeners.delete(listener);
    };
  }

  public async getStatus(): Promise<AuthStatus> {
    return {
      hasUsers: true,
      hasAdmin: true,
      requiresSetupCode: false,
    };
  }

  public async loginWithGoogleIdToken(idToken: string): Promise<AuthApiResult<SessionPayload>> {
    if (!idToken || typeof idToken !== 'string') {
      return { ok: false, error: 'Invalid Google credential.' };
    }
    try {
      const credential = GoogleAuthProvider.credential(idToken);
      const cred = await signInWithCredential(auth, credential);
      if (cred.user.email) {
        saveLastGoogleHint(cred.user.email, cred.user.displayName ?? '');
      }
      await this.#syncFirebaseUser(cred.user);
      if (!this.#user) {
        return { ok: false, error: 'Unable to initialize your account profile.' };
      }
      if (this.#user.accessRole === 'admin') {
        void this.recordAuditEvent({
          category: 'auth',
          action: 'login_success',
          target: this.#user.email,
          summary: 'Signed in via Google One Tap (in-page)',
        });
      }
      return { ok: true, data: { user: this.#user, bookmarks: [...this.#bookmarks] } };
    } catch (error) {
      logClientError('auth.googleOneTap', error);
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to sign in with Google.') };
    }
  }

  public async loginWithGoogle(options?: {
    forceAccountPicker?: boolean;
  }): Promise<AuthApiResult<SessionPayload>> {
    if (!options?.forceAccountPicker && auth.currentUser?.email) {
      await this.#syncFirebaseUser(auth.currentUser);
      if (this.#user) {
        saveLastGoogleHint(auth.currentUser.email, auth.currentUser.displayName ?? '');
        return { ok: true, data: { user: this.#user, bookmarks: [...this.#bookmarks] } };
      }
    }
    if (this.#popupInFlight) {
      return { ok: false, error: 'A sign-in window is already open. Please finish signing in there.' };
    }
    const remembered = options?.forceAccountPicker ? null : loadRememberedGoogleAccount();
    const provider = createGoogleProvider({
      loginHint: remembered?.email,
      forceAccountPicker: options?.forceAccountPicker,
    });
    const priorUid = auth.currentUser?.uid ?? null;
    this.#popupInFlight = true;
    try {
      // Must be called synchronously before any await to preserve the browser user gesture.
      const cred = await signInWithPopup(auth, provider);
      if (cred.user.email) {
        saveLastGoogleHint(cred.user.email, cred.user.displayName ?? '');
      }
      await this.#syncFirebaseUser(cred.user);
      if (!this.#user) {
        return { ok: false, error: 'Unable to initialize your account profile.' };
      }
      if (this.#user.accessRole === 'admin') {
        void this.recordAuditEvent({
          category: 'auth',
          action: 'login_success',
          target: this.#user.email,
          summary: 'Signed in with verified Google account',
        });
      }
      return { ok: true, data: { user: this.#user, bookmarks: [...this.#bookmarks] } };
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      // Recover if credentials landed via OAuth before the browser severed the popup handle.
      if (
        (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') &&
        auth.currentUser?.email &&
        auth.currentUser.uid !== priorUid
      ) {
        saveLastGoogleHint(auth.currentUser.email, auth.currentUser.displayName ?? '');
        await this.#syncFirebaseUser(auth.currentUser);
        if (this.#user) {
          return { ok: true, data: { user: this.#user, bookmarks: [...this.#bookmarks] } };
        }
      }
      logClientError('auth.googlePopup', error, code || undefined);
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to sign in with Google.') };
    } finally {
      this.#popupInFlight = false;
    }
  }

  public async loginWithEmail(
    email: string,
    password: string
  ): Promise<AuthApiResult<SessionPayload & { needsVerification?: boolean }>> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (!password) return { ok: false, error: 'Please enter your password.' };
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      saveLastPasswordProvider();
      await this.#syncFirebaseUser(cred.user);
      if (!this.#user) return { ok: false, error: 'Unable to initialize your account profile.' };
      if (!cred.user.emailVerified) {
        return {
          ok: true,
          data: { user: this.#user, bookmarks: [...this.#bookmarks], needsVerification: true },
        };
      }
      return { ok: true, data: { user: this.#user, bookmarks: [...this.#bookmarks] } };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to sign in with email.') };
    }
  }

  public async registerWithEmail(
    name: string,
    email: string,
    password: string
  ): Promise<AuthApiResult<{ verificationSent: boolean; email: string }>> {
    const cleanName = cleanText(name, 60, '');
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) return { ok: false, error: 'Name must be at least 2 characters.' };
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      saveLastPasswordProvider();
      await updateFirebaseProfile(cred.user, { displayName: cleanName }).catch(() => {});
      await sendEmailVerification(cred.user).catch(() => {});
      await this.#syncFirebaseUser(cred.user);
      return { ok: true, data: { verificationSent: true, email: cleanEmail } };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to create your account.') };
    }
  }

  public async sendPasswordReset(email: string): Promise<AuthApiResult<{ sent: boolean }>> {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return { ok: true, data: { sent: true } };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to send reset email.') };
    }
  }

  public async resendVerificationEmail(): Promise<AuthApiResult<{ sent: boolean }>> {
    if (!auth.currentUser) return { ok: false, error: 'Please sign in first.' };
    try {
      await sendEmailVerification(auth.currentUser);
      return { ok: true, data: { sent: true } };
    } catch (error) {
      return { ok: false, error: mapFirebaseAuthError(error, 'Unable to send verification email.') };
    }
  }

  public async logout(): Promise<void> {
    if (this.#user?.accessRole === 'admin') {
      await this.recordAuditEvent({
        category: 'auth',
        action: 'logout',
        target: this.#user.email,
        summary: 'Signed out of Firebase session',
      });
    }
    await signOut(auth);
  }

  public async updateProfile(patch: {
    name?: string;
    bio?: string;
    accentColor?: string;
  }): Promise<AuthApiResult<{ user: SafeUser }>> {
    const uid = auth.currentUser?.uid;
    if (!uid || !this.#user) return { ok: false, error: 'Please sign in first.' };

    const nextName = patch.name !== undefined ? cleanText(patch.name, 60, '') : this.#user.name;
    if (nextName.length < 2) {
      return { ok: false, error: 'Display name must be 2–60 characters.' };
    }
    const nextBio = patch.bio !== undefined ? patch.bio.trim().slice(0, 240) : this.#user.bio;
    const validAccent =
      patch.accentColor && /^#[0-9a-fA-F]{6}$/.test(patch.accentColor)
        ? patch.accentColor
        : this.#user.accentColor;

    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        name: nextName,
        bio: nextBio,
        accentColor: validAccent,
        lastLoginAt: serverTimestamp(),
      });
      this.#user = { ...this.#user, name: nextName, bio: nextBio, accentColor: validAccent };
      this.#emit();
      return { ok: true, data: { user: this.#user } };
    } catch (error) {
      return {
        ok: false,
        error: formatFirebaseQuotaMessage(error) ?? (handleFirestoreError(error, OperationType.UPDATE, path)),
      };
    }
  }

  public async saveBookmarks(bookmarks: string[]): Promise<AuthApiResult<{ bookmarks: string[] }>> {
    const clean = Array.from(
      new Set(
        bookmarks
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim().slice(0, 128))
          .filter(Boolean)
      )
    ).slice(0, 200);
    this.#bookmarks = clean;

    const uid = auth.currentUser?.uid;
    if (!uid) {
      saveGuestBookmarks(clean);
      return { ok: true, data: { bookmarks: clean } };
    }

    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        bookmarks: clean,
        lastLoginAt: serverTimestamp(),
      });
      return { ok: true, data: { bookmarks: clean } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public async listAdminUsers(): Promise<AuthApiResult<{ users: SafeUser[] }>> {
    if (!this.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    const path = 'users';
    try {
      const snap = await getDocs(query(collection(db, path), limit(100)));
      const users: SafeUser[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : 'User',
          email: typeof data.email === 'string' ? data.email : '',
          role: typeof data.role === 'string' ? data.role : 'Documentation Reader',
          accessRole: data.accessRole === 'admin' ? 'admin' : 'member',
          bio: typeof data.bio === 'string' ? data.bio : '',
          accentColor: typeof data.accentColor === 'string' ? data.accentColor : AVATAR_ACCENTS[0].value,
          createdAt: toIso(data.createdAt),
          lastLoginAt: toIso(data.lastLoginAt),
        };
      });
      return { ok: true, data: { users } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public async setUserRole(
    userId: string,
    accessRole: UserAccessRole
  ): Promise<AuthApiResult<{ user: SafeUser }>> {
    const actorUid = auth.currentUser?.uid;
    if (!actorUid || !this.isAdmin()) {
      return { ok: false, error: 'Administrator privileges required.' };
    }
    if (userId === actorUid && accessRole !== 'admin') {
      return { ok: false, error: 'You cannot remove your own admin role.' };
    }

    const userPath = `users/${userId}`;
    try {
      const batch = writeBatch(db);
      const roleLabel = accessRole === 'admin' ? 'Workspace Admin' : 'Documentation Reader';
      batch.update(doc(db, 'users', userId), {
        accessRole,
        role: roleLabel,
        lastLoginAt: serverTimestamp(),
      });
      if (accessRole === 'admin') {
        batch.set(doc(db, 'admins', userId), {
          uid: userId,
          grantedBy: actorUid,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.delete(doc(db, 'admins', userId));
      }
      await batch.commit();

      const updatedSnap = await getDoc(doc(db, 'users', userId));
      const data = updatedSnap.data() ?? {};
      const user: SafeUser = {
        id: userId,
        name: typeof data.name === 'string' ? data.name : 'User',
        email: typeof data.email === 'string' ? data.email : '',
        role: roleLabel,
        accessRole,
        bio: typeof data.bio === 'string' ? data.bio : '',
        accentColor: typeof data.accentColor === 'string' ? data.accentColor : AVATAR_ACCENTS[0].value,
        createdAt: toIso(data.createdAt),
        lastLoginAt: toIso(data.lastLoginAt),
      };
      void this.recordAuditEvent({
        category: 'auth',
        action: 'role_changed',
        target: user.email || userId,
        summary: `Changed role to ${accessRole}`,
      });
      return { ok: true, data: { user } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }

  public async deleteUser(userId: string): Promise<AuthApiResult<{ deletedId: string }>> {
    const actorUid = auth.currentUser?.uid;
    if (!actorUid || !this.isAdmin()) {
      return { ok: false, error: 'Administrator privileges required.' };
    }
    if (userId === actorUid) {
      return { ok: false, error: 'You cannot delete your own active account.' };
    }
    const path = `users/${userId}`;
    try {
      await deleteDoc(doc(db, 'users', userId));
      await deleteDoc(doc(db, 'admins', userId)).catch(() => {});
      void this.recordAuditEvent({
        category: 'auth',
        action: 'user_deleted',
        target: userId,
        summary: 'Removed user profile document',
      });
      return { ok: true, data: { deletedId: userId } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  public async listSessions(): Promise<AuthApiResult<{ sessions: ActiveSession[] }>> {
    if (!this.#user) return { ok: false, error: 'Please sign in first.' };
    const nowIso = new Date().toISOString();
    return {
      ok: true,
      data: {
        sessions: [
          {
            jti: 'firebase-current',
            device: `${this.getAuthProviderLabel()} (Firebase Auth)`,
            ip: 'managed',
            createdAt: this.#user.lastLoginAt || nowIso,
            lastSeenAt: nowIso,
            expiresAt: this.getSessionExpiresAt(),
            isCurrent: true,
          },
        ],
      },
    };
  }

  public async recordAuditEvent(input: {
    category: AuditCategory;
    action: string;
    target?: string;
    summary: string;
  }): Promise<void> {
    const actor = auth.currentUser;
    if (!actor || !this.isAdmin()) return;
    const path = 'auditEvents';
    try {
      await addDoc(collection(db, path), {
        category: input.category,
        action: input.action.slice(0, 64),
        actorId: actor.uid,
        actorName: cleanText(this.#user?.name ?? actor.displayName ?? 'Admin', 60, 'Admin'),
        target: (input.target ?? '').slice(0, 160),
        summary: cleanText(input.summary, 200, 'Action recorded'),
        timestamp: serverTimestamp(),
      });
    } catch {
      // non-fatal audit logging
    }
  }

  public async listAuditEvents(
    category?: AuditCategory
  ): Promise<AuthApiResult<{ events: AuditEvent[] }>> {
    if (!this.isAdmin()) return { ok: false, error: 'Administrator privileges required.' };
    const path = 'auditEvents';
    try {
      const constraints = category
        ? [where('category', '==', category), orderBy('timestamp', 'desc'), limit(80)]
        : [orderBy('timestamp', 'desc'), limit(80)];
      const snap = await getDocs(query(collection(db, path), ...constraints));
      const events: AuditEvent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id, timestamp: toIso(data.timestamp),
          category: data.category === 'auth' ? 'auth' : 'content',
          action: typeof data.action === 'string' ? data.action : 'event',
          actorId: typeof data.actorId === 'string' ? data.actorId : null,
          actorName: typeof data.actorName === 'string' ? data.actorName : 'Admin',
          target: typeof data.target === 'string' ? data.target : '',
          summary: typeof data.summary === 'string' ? data.summary : '', ip: '',
        };
      });
      return { ok: true, data: { events } };
    } catch (error) {
      const quotaMsg = formatFirebaseQuotaMessage(error);
      if (quotaMsg) return { ok: false, error: quotaMsg };
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}

export const authClient = new AuthClient();
