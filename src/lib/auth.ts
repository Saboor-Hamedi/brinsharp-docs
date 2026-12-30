import { SafeUser } from '../types/docs';

interface StoredUserRecord extends SafeUser {
  salt: string;
  passwordHash: string;
}

const AUTH_KEYS = {
  users: 'lumina-docs-users-v1',
  session: 'lumina-docs-session-v1',
  bookmarksPrefix: 'lumina-docs-bookmarks-v1:',
};

export const AVATAR_ACCENTS = [
  { value: '#47c99f', label: 'Sage Emerald' },
  { value: '#7aa2f7', label: 'Cobalt Sky' },
  { value: '#a78bfa', label: 'Soft Violet' },
  { value: '#56b6c2', label: 'Glacier Teal' },
  { value: '#e5b567', label: 'Warm Amber' },
  { value: '#e07a96', label: 'Dusty Rose' },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const payload = encoder.encode(`lumina-auth:${salt}:${password}`);
  const buffer = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

function toSafeUser(record: StoredUserRecord): SafeUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    bio: record.bio,
    accentColor: record.accentColor,
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
  };
}

function readUsers(): StoredUserRecord[] {
  const list = safeRead<StoredUserRecord[]>(AUTH_KEYS.users, []);
  return Array.isArray(list) ? list : [];
}

function writeUsers(users: StoredUserRecord[]): void {
  try {
    localStorage.setItem(AUTH_KEYS.users, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCurrentUser(): SafeUser | null {
  try {
    const session = safeRead<{ userId?: string } | null>(AUTH_KEYS.session, null);
    if (!session?.userId) return null;
    const found = readUsers().find((u) => u.id === session.userId);
    return found ? toSafeUser(found) : null;
  } catch {
    return null;
  }
}

export function getRegisteredCount(): number {
  return readUsers().length;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getPasswordStrength(password: string): {
  score: number;
  label: string;
} {
  if (!password) return { score: 0, label: 'Enter password' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Very strong'];
  return { score, label: labels[Math.min(4, score)] };
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  role?: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (name.length < 2) return { error: 'Please enter a display name (at least 2 characters).' };
  if (!isValidEmail(email)) return { error: 'Please enter a valid email address.' };
  if (password.length < 6) return { error: 'Password must be at least 6 characters.' };

  const users = readUsers();
  if (users.some((u) => u.email === email)) {
    return { error: 'An account with this email already exists. Try signing in.' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const now = new Date().toISOString();

  const record: StoredUserRecord = {
    id: `usr-${crypto.randomUUID()}`,
    name,
    email,
    role: input.role?.trim() || (users.length === 0 ? 'Workspace Owner' : 'Documentation Author'),
    bio: 'Building calm, local-first docs inside Lumina.',
    accentColor: AVATAR_ACCENTS[users.length % AVATAR_ACCENTS.length].value,
    createdAt: now,
    lastLoginAt: now,
    salt,
    passwordHash,
  };

  writeUsers([...users, record]);
  localStorage.setItem(AUTH_KEYS.session, JSON.stringify({ userId: record.id, createdAt: now }));
  return { user: toSafeUser(record) };
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ user?: SafeUser; error?: string }> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!isValidEmail(email)) return { error: 'Please enter a valid email address.' };
  if (!password) return { error: 'Please enter your password.' };

  const users = readUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    return { error: 'No local account found for that email. Register first.' };
  }

  const record = users[idx];
  const candidate = await hashPassword(password, record.salt);
  if (candidate !== record.passwordHash) {
    return { error: 'Incorrect password. Please try again.' };
  }

  const now = new Date().toISOString();
  const updated: StoredUserRecord = { ...record, lastLoginAt: now };
  const nextUsers = [...users];
  nextUsers[idx] = updated;
  writeUsers(nextUsers);
  localStorage.setItem(AUTH_KEYS.session, JSON.stringify({ userId: updated.id, createdAt: now }));
  return { user: toSafeUser(updated) };
}

export function logoutAccount(): void {
  try {
    localStorage.removeItem(AUTH_KEYS.session);
  } catch {
    // ignore
  }
}

export function updateAccountProfile(
  userId: string,
  patch: Partial<Pick<SafeUser, 'name' | 'role' | 'bio' | 'accentColor'>>
): SafeUser | null {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;

  const updated: StoredUserRecord = {
    ...users[idx],
    name: patch.name?.trim() || users[idx].name,
    role: patch.role?.trim() || users[idx].role,
    bio: typeof patch.bio === 'string' ? patch.bio.trim() : users[idx].bio,
    accentColor: patch.accentColor || users[idx].accentColor,
  };
  const next = [...users];
  next[idx] = updated;
  writeUsers(next);
  return toSafeUser(updated);
}

export async function changeAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  if (newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) return { ok: false, error: 'Account not found.' };

  const currentHash = await hashPassword(currentPassword, users[idx].salt);
  if (currentHash !== users[idx].passwordHash) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const nextSalt = generateSalt();
  const nextHash = await hashPassword(newPassword, nextSalt);
  const next = [...users];
  next[idx] = { ...users[idx], salt: nextSalt, passwordHash: nextHash };
  writeUsers(next);
  return { ok: true };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function loadUserBookmarks(userId: string | null): string[] {
  const key = `${AUTH_KEYS.bookmarksPrefix}${userId ?? 'guest'}`;
  const list = safeRead<string[]>(key, []);
  return Array.isArray(list) ? list : [];
}

export function saveUserBookmarks(userId: string | null, postIds: string[]): void {
  const key = `${AUTH_KEYS.bookmarksPrefix}${userId ?? 'guest'}`;
  try {
    localStorage.setItem(key, JSON.stringify(postIds));
  } catch {
    // ignore
  }
}
