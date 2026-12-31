import { Timestamp } from 'firebase/firestore';

const GUEST_BOOKMARKS_KEY = 'lumina-docs-bookmarks-v1:guest';

export const AVATAR_ACCENTS = [
  { value: '#47c99f', label: 'Sage Emerald' },
  { value: '#7aa2f7', label: 'Cobalt Sky' },
  { value: '#a78bfa', label: 'Soft Violet' },
  { value: '#56b6c2', label: 'Glacier Teal' },
  { value: '#e5b567', label: 'Warm Amber' },
  { value: '#e07a96', label: 'Dusty Rose' },
];

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function loadGuestBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveGuestBookmarks(postIds: string[]): void {
  try {
    localStorage.setItem(GUEST_BOOKMARKS_KEY, JSON.stringify(postIds.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

export function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

export function cleanText(raw: string | null | undefined, max: number, fallback: string): string {
  const trimmed = (raw ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return (trimmed || fallback).slice(0, max);
}
