export type DocStatus = 'published' | 'draft' | 'archived';

export type ViewMode = 'home' | 'docs' | 'shortcuts' | 'admin' | 'auth' | 'dashboard';

export type AuthMode = 'login' | 'register';

export type AdminTab = 'posts' | 'downloads' | 'feedback' | 'users' | 'audit' | 'export' | 'settings';

export type ThemeMode = 'light' | 'dark';

export type UserAccessRole = 'admin' | 'member';

export interface SafeUser {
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

export interface AuthStatus {
  hasUsers: boolean;
  hasAdmin: boolean;
  requiresSetupCode: boolean;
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

export interface DocRevision {
  id: string;
  postId: string;
  title: string;
  excerpt: string;
  categoryId: string;
  status: DocStatus;
  tags: string[];
  content: string;
  author: string;
  note: string;
  savedAt: string;
  wordCount: number;
}

export interface DocFeedback {
  helpful: number;
  notHelpful: number;
}

export type DownloadPlatformId =
  | 'macos_dmg'
  | 'windows_exe'
  | 'windows_msi'
  | 'linux_appimage'
  | 'linux_deb';

export type DownloadSource = 'hero' | 'section_primary' | 'card' | 'card_secondary';

export interface DownloadStat {
  platform: DownloadPlatformId;
  fileName: string;
  count: number;
  lastVersion: string;
  updatedAt: string;
}

export interface DownloadEvent {
  id: string;
  platform: DownloadPlatformId;
  fileName: string;
  version: string;
  source: DownloadSource;
  userUid: string;
  userName: string;
  createdAt: string;
}

export type FeedbackSuggestionStatus = 'open' | 'resolved' | 'dismissed';

export interface DocFeedbackSuggestion {
  id: string;
  postId: string;
  postTitle: string;
  postSlug: string;
  categoryId: string;
  authorUid: string;
  authorName: string;
  suggestion: string;
  status: FeedbackSuggestionStatus;
  createdAt: string;
}

export interface DocsPayload {
  posts: DocPost[];
  categories: DocCategory[];
  config: SiteConfig;
  feedback: Record<string, DocFeedback>;
}

export interface ActiveSession {
  jti: string;
  device: string;
  ip: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: number;
  isCurrent: boolean;
}

export type AuditCategory = 'auth' | 'content';

export interface AuditEvent {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actorId: string | null;
  actorName: string;
  target: string;
  summary: string;
  ip: string;
}

export type SearchMatchSource = 'browse' | 'title' | 'tag' | 'heading' | 'fulltext' | 'trigram';

export interface SearchResultItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  categoryId: string;
  categoryName: string;
  status: DocStatus;
  order: number;
  featured: boolean;
  tags: string[];
  author: string;
  updatedAt: string;
  score: number;
  matchSource: SearchMatchSource;
  snippet: string;
  headingId?: string;
  headingText?: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResultItem[];
  total: number;
  suggestion: string | null;
  tookMs: number;
  engine: 'supabase-pg-trgm' | 'local-trigram';
}
