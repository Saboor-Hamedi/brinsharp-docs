export type DocStatus = 'published' | 'draft' | 'archived';

export type ViewMode = 'home' | 'docs' | 'shortcuts' | 'admin' | 'auth' | 'dashboard';

export type AuthMode = 'login' | 'register';

export type AdminTab = 'posts' | 'export' | 'settings';

export type ThemeMode = 'light' | 'dark';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: string;
  bio: string;
  accentColor: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface DocCategory {
  id: string;
  name: string;
  description: string;
  order: number;
}

export interface DocPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string;
  status: DocStatus;
  order: number;
  featured: boolean;
  tags: string[];
  content: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface SiteConfig {
  siteName: string;
  tagline: string;
  repoUrl: string;
  license: string;
  adminName: string;
  defaultExportTheme: ThemeMode;
  adminLockEnabled: boolean;
  adminPasscodeHash: string | null;
}

export interface ExportBundle {
  schemaVersion: string;
  exportedAt: string;
  source: string;
  siteConfig: Omit<SiteConfig, 'adminPasscodeHash' | 'adminLockEnabled'>;
  categories: DocCategory[];
  posts: DocPost[];
}

export interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

export interface ShortcutItem {
  id: string;
  category: string;
  action: string;
  description: string;
  winKeys: string[];
  macKeys: string[];
}
