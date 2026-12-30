import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALLOWED_ACCENTS,
  checkPasswordPolicy,
  fromBase64Url,
  hashPasswordScrypt,
  isValidEmail,
  safeEqualStrings,
  sanitizeText,
  summarizeUserAgent,
  toBase64Url,
  verifyPasswordScrypt,
} from './authHelpers.ts';

export type UserAccessRole = 'admin' | 'member';

export interface SafeUserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  accessRole: UserAccessRole;
  bio: string;
  accentColor: string;
  createdAt: string;
  lastLoginAt: string;
}

interface InternalUserRecord extends SafeUserRecord {
  passwordHash: string;
  tokenVersion: number;
  bookmarks: string[];
}

interface AuthStoreData {
  version: number;
  users: InternalUserRecord[];
}

interface SessionPayload {
  jti: string;
  sub: string;
  role: UserAccessRole;
  tv: number;
  iat: number;
  exp: number;
}

interface ActiveSessionMeta {
  jti: string;
  userId: string;
  tokenVersion: number;
  device: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
}

export interface SafeActiveSession {
  jti: string;
  device: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
  isCurrent: boolean;
}

interface RateBucket {
  failures: number[];
  lockedUntil: number;
}

export interface AuthResult<T = SafeUserRecord> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  retryAfterSec?: number;
}

export interface AuthSessionData {
  token: string;
  user: SafeUserRecord;
  bookmarks: string[];
  expiresAt: number;
}

export interface SessionContext {
  ip?: string;
  userAgent?: string;
}

const SESSION_TTL_SEC = 60 * 60 * 8; // 8 hours
const RATE_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 5 * 60 * 1000;
const MAX_FAILURES_EMAIL = 5;
const MAX_FAILURES_IP = 12;

function toSafeUser(record: InternalUserRecord): SafeUserRecord {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    accessRole: record.accessRole,
    bio: record.bio,
    accentColor: record.accentColor,
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
  };
}

export class ServerAuthEngine {
  private readonly storePath: string;
  private readonly signingKey: Buffer;
  private readonly revokedTokens: Map<string, number> = new Map();
  private readonly sessions: Map<string, ActiveSessionMeta> = new Map();
  private readonly emailBuckets: Map<string, RateBucket> = new Map();
  private readonly ipBuckets: Map<string, RateBucket> = new Map();
  private users: InternalUserRecord[] = [];
  private dummyHash: string = '';

  constructor(baseDir: string = process.cwd()) {
    const dataDir = path.resolve(baseDir, '.data');
    this.storePath = path.join(dataDir, 'auth-store.json');

    const envSecret = process.env.SESSION_SECRET?.trim();
    this.signingKey =
      envSecret && envSecret.length >= 32
        ? Buffer.from(envSecret, 'utf8')
        : crypto.randomBytes(32);

    this.loadStore(dataDir);
    void hashPasswordScrypt(crypto.randomBytes(24).toString('hex')).then((hash) => {
      this.dummyHash = hash;
    });
  }

  private loadStore(dataDir: string): void {
    try {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      if (!fs.existsSync(this.storePath)) {
        this.users = [];
        return;
      }
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AuthStoreData>;
      if (Array.isArray(parsed.users)) {
        this.users = parsed.users.filter(
          (u): u is InternalUserRecord =>
            Boolean(u && typeof u.id === 'string' && typeof u.email === 'string' && typeof u.passwordHash === 'string')
        );
      }
    } catch {
      this.users = [];
    }
  }

  private saveStore(): void {
    const dir = path.dirname(this.storePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.storePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    const payload: AuthStoreData = { version: 2, users: this.users };
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.storePath);
  }

  private getSetupCode(): string | null {
    const code = process.env.ADMIN_SETUP_CODE?.trim();
    return code && code.length > 0 ? code : null;
  }

  private sweepExpired(): void {
    const nowSec = Math.floor(Date.now() / 1000);
    const nowMs = Date.now();
    for (const [jti, exp] of this.revokedTokens.entries()) {
      if (exp <= nowSec) this.revokedTokens.delete(jti);
    }
    for (const [jti, meta] of this.sessions.entries()) {
      if (meta.expiresAt <= nowMs) this.sessions.delete(jti);
    }
  }

  private checkRateLimit(bucketMap: Map<string, RateBucket>, key: string): number {
    const now = Date.now();
    const bucket = bucketMap.get(key);
    if (!bucket) return 0;
    if (bucket.lockedUntil > now) {
      return Math.ceil((bucket.lockedUntil - now) / 1000);
    }
    bucket.failures = bucket.failures.filter((t) => now - t < RATE_WINDOW_MS);
    if (bucket.failures.length === 0) bucketMap.delete(key);
    return 0;
  }

  private recordFailure(bucketMap: Map<string, RateBucket>, key: string, max: number): void {
    const now = Date.now();
    const bucket = bucketMap.get(key) ?? { failures: [], lockedUntil: 0 };
    bucket.failures = bucket.failures.filter((t) => now - t < RATE_WINDOW_MS);
    bucket.failures.push(now);
    if (bucket.failures.length >= max) {
      bucket.lockedUntil = now + LOCKOUT_MS;
      bucket.failures = [];
    }
    bucketMap.set(key, bucket);
  }

  private clearFailures(bucketMap: Map<string, RateBucket>, key: string): void {
    bucketMap.delete(key);
  }

  private dropUserSessions(userId: string): void {
    for (const [jti, meta] of this.sessions.entries()) {
      if (meta.userId === userId) this.sessions.delete(jti);
    }
  }

  private signToken(
    user: InternalUserRecord,
    ctx?: SessionContext
  ): { token: string; expiresAt: number } {
    const nowSec = Math.floor(Date.now() / 1000);
    const exp = nowSec + SESSION_TTL_SEC;
    const jti = crypto.randomUUID();
    const payload: SessionPayload = {
      jti,
      sub: user.id,
      role: user.accessRole,
      tv: user.tokenVersion,
      iat: nowSec,
      exp,
    };
    const headerB64 = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payloadB64 = toBase64Url(JSON.stringify(payload));
    const sig = crypto
      .createHmac('sha256', this.signingKey)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');
    const expiresAt = exp * 1000;
    const nowIso = new Date().toISOString();

    this.sessions.set(jti, {
      jti,
      userId: user.id,
      tokenVersion: user.tokenVersion,
      device: summarizeUserAgent(ctx?.userAgent),
      ip: sanitizeText(ctx?.ip ?? 'local', 64) || 'local',
      createdAt: nowIso,
      lastSeenAt: nowIso,
      expiresAt,
    });

    return { token: `${headerB64}.${payloadB64}.${sig}`, expiresAt };
  }

  public verifyToken(token: string | null | undefined): {
    user: InternalUserRecord;
    payload: SessionPayload;
  } | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.signingKey)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');
    if (!safeEqualStrings(sigB64, expectedSig)) return null;

    try {
      const payload = JSON.parse(fromBase64Url(payloadB64).toString('utf8')) as SessionPayload;
      const nowSec = Math.floor(Date.now() / 1000);
      if (!payload || typeof payload.sub !== 'string' || typeof payload.jti !== 'string') {
        return null;
      }
      if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
      this.sweepExpired();
      if (this.revokedTokens.has(payload.jti)) return null;

      const user = this.users.find((u) => u.id === payload.sub);
      if (!user) return null;
      if (user.tokenVersion !== payload.tv || user.accessRole !== payload.role) return null;

      const meta = this.sessions.get(payload.jti);
      if (meta && Date.now() - Date.parse(meta.lastSeenAt) > 60_000) {
        meta.lastSeenAt = new Date().toISOString();
      }
      return { user, payload };
    } catch {
      return null;
    }
  }

  public getStatus(): {
    hasUsers: boolean;
    hasAdmin: boolean;
    requiresSetupCode: boolean;
  } {
    const hasAdmin = this.users.some((u) => u.accessRole === 'admin');
    return {
      hasUsers: this.users.length > 0,
      hasAdmin,
      requiresSetupCode: Boolean(this.getSetupCode()),
    };
  }

  public listUserSessions(userId: string, currentJti: string): SafeActiveSession[] {
    this.sweepExpired();
    const user = this.users.find((u) => u.id === userId);
    if (!user) return [];
    const results: SafeActiveSession[] = [];
    for (const meta of this.sessions.values()) {
      if (meta.userId === userId && meta.tokenVersion === user.tokenVersion && !this.revokedTokens.has(meta.jti)) {
        results.push({
          jti: meta.jti,
          device: meta.device,
          ip: meta.ip,
          createdAt: meta.createdAt,
          lastSeenAt: meta.lastSeenAt,
          expiresAt: meta.expiresAt,
          isCurrent: meta.jti === currentJti,
        });
      }
    }
    return results.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.lastSeenAt.localeCompare(a.lastSeenAt));
  }

  public revokeUserSession(userId: string, targetJti: string): AuthResult<{ revokedJti: string }> {
    const meta = this.sessions.get(targetJti);
    if (!meta || meta.userId !== userId) {
      return { ok: false, status: 404, error: 'Active session not found.' };
    }
    this.revokedTokens.set(targetJti, Math.floor(meta.expiresAt / 1000));
    this.sessions.delete(targetJti);
    return { ok: true, status: 200, data: { revokedJti: targetJti } };
  }

  public async register(
    input: { name?: unknown; email?: unknown; password?: unknown; setupCode?: unknown },
    clientIp: string,
    ctx?: SessionContext
  ): Promise<AuthResult<AuthSessionData>> {
    const ipRetry = this.checkRateLimit(this.ipBuckets, clientIp);
    if (ipRetry > 0) {
      return {
        ok: false,
        status: 429,
        retryAfterSec: ipRetry,
        error: `Too many attempts. Please wait ${ipRetry}s before trying again.`,
      };
    }

    const name = sanitizeText(input.name, 60);
    const email = sanitizeText(input.email, 254).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';
    const setupCode = typeof input.setupCode === 'string' ? input.setupCode.trim() : '';

    if (name.length < 2) {
      return { ok: false, status: 400, error: 'Display name must be 2–60 characters.' };
    }
    if (!isValidEmail(email)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    const pwError = checkPasswordPolicy(password);
    if (pwError) {
      return { ok: false, status: 400, error: pwError };
    }

    if (this.users.some((u) => u.email === email)) {
      this.recordFailure(this.ipBuckets, clientIp, MAX_FAILURES_IP);
      return { ok: false, status: 409, error: 'Unable to register with that email address.' };
    }

    const hasAdmin = this.users.some((u) => u.accessRole === 'admin');
    const configuredCode = this.getSetupCode();
    let accessRole: UserAccessRole = 'member';

    if (configuredCode && setupCode && safeEqualStrings(setupCode, configuredCode)) {
      accessRole = 'admin';
    } else if (!hasAdmin && !configuredCode) {
      accessRole = 'admin';
    }

    const passwordHash = await hashPasswordScrypt(password);
    const now = new Date().toISOString();
    const accentList = Array.from(ALLOWED_ACCENTS);
    const record: InternalUserRecord = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      role: accessRole === 'admin' ? 'Workspace Owner' : 'Documentation Reader',
      accessRole,
      bio: 'Building calm, local-first docs inside Lumina.',
      accentColor: accentList[this.users.length % accentList.length],
      createdAt: now,
      lastLoginAt: now,
      passwordHash,
      tokenVersion: 1,
      bookmarks: [],
    };

    this.users.push(record);
    this.saveStore();
    const { token, expiresAt } = this.signToken(record, ctx ?? { ip: clientIp });
    return {
      ok: true,
      status: 201,
      data: { token, user: toSafeUser(record), bookmarks: [], expiresAt },
    };
  }

  public async login(
    input: { email?: unknown; password?: unknown },
    clientIp: string,
    ctx?: SessionContext
  ): Promise<AuthResult<AuthSessionData>> {
    const email = sanitizeText(input.email, 254).toLowerCase();
    const password = typeof input.password === 'string' ? input.password : '';

    const ipRetry = this.checkRateLimit(this.ipBuckets, clientIp);
    const emailRetry = email ? this.checkRateLimit(this.emailBuckets, email) : 0;
    const waitSec = Math.max(ipRetry, emailRetry);
    if (waitSec > 0) {
      return {
        ok: false,
        status: 429,
        retryAfterSec: waitSec,
        error: `Account temporarily locked due to failed attempts. Retry in ${waitSec}s.`,
      };
    }

    if (!isValidEmail(email) || !password) {
      return { ok: false, status: 400, error: 'Enter a valid email and password.' };
    }

    const idx = this.users.findIndex((u) => u.email === email);
    if (idx === -1) {
      if (this.dummyHash) {
        await verifyPasswordScrypt(password, this.dummyHash);
      }
      this.recordFailure(this.ipBuckets, clientIp, MAX_FAILURES_IP);
      this.recordFailure(this.emailBuckets, email, MAX_FAILURES_EMAIL);
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }

    const user = this.users[idx];
    const valid = await verifyPasswordScrypt(password, user.passwordHash);
    if (!valid) {
      this.recordFailure(this.ipBuckets, clientIp, MAX_FAILURES_IP);
      this.recordFailure(this.emailBuckets, email, MAX_FAILURES_EMAIL);
      return { ok: false, status: 401, error: 'Invalid email or password.' };
    }

    this.clearFailures(this.emailBuckets, email);
    user.lastLoginAt = new Date().toISOString();
    this.saveStore();

    const { token, expiresAt } = this.signToken(user, ctx ?? { ip: clientIp });
    return {
      ok: true,
      status: 200,
      data: { token, user: toSafeUser(user), bookmarks: [...user.bookmarks], expiresAt },
    };
  }

  public logout(payload: SessionPayload): void {
    this.revokedTokens.set(payload.jti, payload.exp);
    this.sessions.delete(payload.jti);
    this.sweepExpired();
  }

  public getSessionInfo(user: InternalUserRecord): { user: SafeUserRecord; bookmarks: string[] } {
    return { user: toSafeUser(user), bookmarks: [...user.bookmarks] };
  }

  public getUserName(userId: string): string {
    return this.users.find((u) => u.id === userId)?.name ?? 'User';
  }

  public updateProfile(
    userId: string,
    input: { name?: unknown; bio?: unknown; accentColor?: unknown }
  ): AuthResult<SafeUserRecord> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return { ok: false, status: 404, error: 'Account not found.' };

    const nextName = input.name !== undefined ? sanitizeText(input.name, 60) : user.name;
    if (nextName.length < 2) {
      return { ok: false, status: 400, error: 'Display name must be 2–60 characters.' };
    }
    const nextBio = input.bio !== undefined ? sanitizeText(input.bio, 240) : user.bio;
    const nextAccent =
      typeof input.accentColor === 'string' && ALLOWED_ACCENTS.has(input.accentColor)
        ? input.accentColor
        : user.accentColor;

    user.name = nextName;
    user.bio = nextBio;
    user.accentColor = nextAccent;
    this.saveStore();
    return { ok: true, status: 200, data: toSafeUser(user) };
  }

  public async changePassword(
    userId: string,
    currentPassword: unknown,
    newPassword: unknown,
    currentPayload: SessionPayload,
    ctx?: SessionContext
  ): Promise<AuthResult<AuthSessionData>> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return { ok: false, status: 404, error: 'Account not found.' };

    const curr = typeof currentPassword === 'string' ? currentPassword : '';
    const next = typeof newPassword === 'string' ? newPassword : '';
    const valid = await verifyPasswordScrypt(curr, user.passwordHash);
    if (!valid) {
      return { ok: false, status: 401, error: 'Current password is incorrect.' };
    }
    const pwError = checkPasswordPolicy(next);
    if (pwError) return { ok: false, status: 400, error: pwError };
    if (curr === next) {
      return { ok: false, status: 400, error: 'New password must be different from current password.' };
    }

    user.passwordHash = await hashPasswordScrypt(next);
    user.tokenVersion += 1;
    this.revokedTokens.set(currentPayload.jti, currentPayload.exp);
    this.dropUserSessions(user.id);
    this.saveStore();

    const { token, expiresAt } = this.signToken(user, ctx);
    return {
      ok: true,
      status: 200,
      data: { token, user: toSafeUser(user), bookmarks: [...user.bookmarks], expiresAt },
    };
  }

  public claimAdmin(
    userId: string,
    setupCode: unknown,
    clientIp: string,
    ctx?: SessionContext
  ): AuthResult<AuthSessionData> {
    const ipRetry = this.checkRateLimit(this.ipBuckets, `claim:${clientIp}`);
    if (ipRetry > 0) {
      return {
        ok: false,
        status: 429,
        retryAfterSec: ipRetry,
        error: `Too many setup attempts. Retry in ${ipRetry}s.`,
      };
    }

    const user = this.users.find((u) => u.id === userId);
    if (!user) return { ok: false, status: 404, error: 'Account not found.' };
    if (user.accessRole === 'admin') {
      const { token, expiresAt } = this.signToken(user, ctx ?? { ip: clientIp });
      return {
        ok: true,
        status: 200,
        data: { token, user: toSafeUser(user), bookmarks: [...user.bookmarks], expiresAt },
      };
    }

    const configuredCode = this.getSetupCode();
    const provided = typeof setupCode === 'string' ? setupCode.trim() : '';
    const hasAdmin = this.users.some((u) => u.accessRole === 'admin');
    const authorized =
      (configuredCode && provided.length > 0 && safeEqualStrings(provided, configuredCode)) ||
      (!configuredCode && !hasAdmin);

    if (!authorized) {
      this.recordFailure(this.ipBuckets, `claim:${clientIp}`, MAX_FAILURES_EMAIL);
      return {
        ok: false,
        status: 403,
        error: configuredCode
          ? 'Invalid admin setup code.'
          : 'An administrator already exists. Ask an admin to grant access.',
      };
    }

    user.accessRole = 'admin';
    user.role = 'Workspace Owner';
    user.tokenVersion += 1;
    this.dropUserSessions(user.id);
    this.saveStore();
    const { token, expiresAt } = this.signToken(user, ctx ?? { ip: clientIp });
    return {
      ok: true,
      status: 200,
      data: { token, user: toSafeUser(user), bookmarks: [...user.bookmarks], expiresAt },
    };
  }

  public setBookmarks(userId: string, rawIds: unknown): AuthResult<string[]> {
    const user = this.users.find((u) => u.id === userId);
    if (!user) return { ok: false, status: 404, error: 'Account not found.' };
    if (!Array.isArray(rawIds)) {
      return { ok: false, status: 400, error: 'Bookmarks must be an array of IDs.' };
    }
    const clean = Array.from(
      new Set(
        rawIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => sanitizeText(id, 100))
          .filter(Boolean)
      )
    ).slice(0, 200);
    user.bookmarks = clean;
    this.saveStore();
    return { ok: true, status: 200, data: clean };
  }

  public listUsers(): SafeUserRecord[] {
    return this.users.map(toSafeUser);
  }

  public updateUserRole(
    actorId: string,
    targetId: string,
    nextRole: unknown
  ): AuthResult<SafeUserRecord> {
    if (nextRole !== 'admin' && nextRole !== 'member') {
      return { ok: false, status: 400, error: 'Invalid role value.' };
    }
    const target = this.users.find((u) => u.id === targetId);
    if (!target) return { ok: false, status: 404, error: 'User not found.' };
    if (actorId === targetId && nextRole !== 'admin') {
      return { ok: false, status: 400, error: 'You cannot remove your own admin role.' };
    }
    const adminCount = this.users.filter((u) => u.accessRole === 'admin').length;
    if (target.accessRole === 'admin' && nextRole === 'member' && adminCount <= 1) {
      return { ok: false, status: 400, error: 'At least one administrator must remain.' };
    }

    target.accessRole = nextRole;
    target.role = nextRole === 'admin' ? 'Workspace Admin' : 'Documentation Reader';
    target.tokenVersion += 1;
    this.dropUserSessions(target.id);
    this.saveStore();
    return { ok: true, status: 200, data: toSafeUser(target) };
  }

  public deleteUser(actorId: string, targetId: string): AuthResult<{ deletedId: string }> {
    if (actorId === targetId) {
      return { ok: false, status: 400, error: 'You cannot delete your own active account.' };
    }
    const idx = this.users.findIndex((u) => u.id === targetId);
    if (idx === -1) return { ok: false, status: 404, error: 'User not found.' };
    const target = this.users[idx];
    const adminCount = this.users.filter((u) => u.accessRole === 'admin').length;
    if (target.accessRole === 'admin' && adminCount <= 1) {
      return { ok: false, status: 400, error: 'At least one administrator must remain.' };
    }

    this.users.splice(idx, 1);
    this.dropUserSessions(target.id);
    this.saveStore();
    return { ok: true, status: 200, data: { deletedId: targetId } };
  }
}
