import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/PWAControls';
import type { SavePostInput } from './components/PostEditorModal';
import { DEFAULT_CATEGORIES, DEFAULT_SITE_CONFIG } from './data/seedDocs';
import {
  authClient,
  loadGuestBookmarks,
  saveGuestBookmarks,
} from './lib/auth';
import { docsClient } from './lib/docsApi';
import {
  applyThemeToDom,
  loadThemePreference,
  saveThemePreference,
} from './lib/storage';
import {
  AdminTab,
  AuthMode,
  DocCategory,
  DocFeedback,
  DocPost,
  DocStatus,
  SafeUser,
  SiteConfig,
  ThemeMode,
  ViewMode,
} from './types/docs';

// Code-split secondary views and heavy modals to keep initial Home load featherlight
const DocsView = lazy(() =>
  import('./components/DocsView').then((m) => ({ default: m.DocsView }))
);
const ShortcutsView = lazy(() =>
  import('./components/ShortcutsView').then((m) => ({ default: m.ShortcutsView }))
);
const AuthView = lazy(() =>
  import('./components/AuthView').then((m) => ({ default: m.AuthView }))
);
const UserDashboardView = lazy(() =>
  import('./components/UserDashboardView').then((m) => ({ default: m.UserDashboardView }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const PostEditorModal = lazy(() =>
  import('./components/PostEditorModal').then((m) => ({ default: m.PostEditorModal }))
);

function ViewSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-5 py-12 sm:px-8" aria-busy="true">
      <div className="lumina-skeleton h-8 w-56 rounded-xl" />
      <div className="lumina-skeleton h-4 w-80 max-w-full rounded-lg opacity-75" />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="lumina-skeleton h-28 rounded-2xl" />
        <div className="lumina-skeleton h-28 rounded-2xl" />
        <div className="lumina-skeleton h-28 rounded-2xl" />
      </div>
      <div className="lumina-skeleton h-64 rounded-2xl opacity-70" />
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [adminTab, setAdminTab] = useState<AdminTab>('posts');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [user, setUser] = useState<SafeUser | null>(() => authClient.getUser());
  const [bookmarks, setBookmarks] = useState<string[]>(() => loadGuestBookmarks());
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [posts, setPosts] = useState<DocPost[]>([]);
  const [categories, setCategories] = useState<DocCategory[]>(DEFAULT_CATEGORIES);
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, DocFeedback>>({});
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<DocPost | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const isInitialThemeRef = useRef(true);
  const appliedDeepLinkRef = useRef(false);

  const [needsSeed, setNeedsSeed] = useState(false);

  const isAdmin = user?.accessRole === 'admin';
  const isAuthenticated = Boolean(user);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  const refreshDocs = useCallback(async () => {
    const res = await docsClient.fetchDocs();
    if (!res.ok || !res.data) {
      if (res.error) notify(res.error);
      return;
    }
    setPosts(res.data.posts);
    setCategories(res.data.categories);
    setConfig(res.data.config);
    setFeedbackMap(res.data.feedback ?? {});
    setNeedsSeed(Boolean(res.data.needsSeed));

    if (!appliedDeepLinkRef.current) {
      appliedDeepLinkRef.current = true;
      const slug = new URLSearchParams(window.location.search).get('doc');
      if (slug) {
        const match = res.data.posts.find((p) => p.slug === slug);
        if (match) {
          setSelectedPostId(match.id);
          setView('docs');
        }
      }
    }
  }, [notify]);

  useEffect(
    () =>
      authClient.subscribe((nextUser, nextBookmarks) => {
        setUser(nextUser);
        setBookmarks(nextBookmarks);
      }),
    []
  );

  useEffect(() => {
    void refreshDocs();
  }, [isAdmin, refreshDocs]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    applyThemeToDom(theme, !isInitialThemeRef.current);
    isInitialThemeRef.current = false;
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    if (view === 'dashboard' && !user) {
      setAuthMode('login');
      setView('auth');
    } else if (view === 'admin' && !isAdmin) {
      if (!user) {
        setAuthMode('login');
        setView('auth');
      } else {
        setView('dashboard');
      }
    }
  }, [view, user, isAdmin]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenSearch = useCallback(() => setSearchOpen(true), []);
  const handleCloseSearch = useCallback(() => setSearchOpen(false), []);

  const handleNavigate = useCallback(
    (nextView: ViewMode) => {
      if (nextView === 'dashboard' && !user) {
        setAuthMode('login');
        setView('auth');
      } else if (nextView === 'admin' && !isAdmin) {
        if (!user) {
          setAuthMode('login');
          setView('auth');
          notify('Sign in as an administrator to access the Admin Console.');
        } else {
          notify('Administrator privileges are required to open Admin.');
        }
        return;
      } else {
        setView(nextView);
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [user, isAdmin, notify]
  );

  const handleOpenAuth = useCallback((mode: AuthMode) => {
    setAuthMode(mode);
    setView('auth');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleOpenLogin = useCallback(() => handleOpenAuth('login'), [handleOpenAuth]);

  const handleOpenAdminPosts = useCallback(() => {
    setAdminTab('posts');
    handleNavigate('admin');
  }, [handleNavigate]);

  const handleAuthenticated = useCallback(
    (signedInUser: SafeUser, serverBookmarks: string[], mode: AuthMode) => {
      setUser(signedInUser);
      setBookmarks(serverBookmarks);
      setView(signedInUser.accessRole === 'admin' && mode === 'register' ? 'admin' : 'dashboard');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      notify(
        mode === 'register'
          ? signedInUser.accessRole === 'admin'
            ? `Workspace Admin created for ${signedInUser.name}.`
            : `Welcome to Lumina, ${signedInUser.name}!`
          : `Welcome back, ${signedInUser.name}.`
      );
    },
    [notify]
  );

  const handleLogout = useCallback(async () => {
    await authClient.logout();
    setBookmarks(loadGuestBookmarks());
    setEditorOpen(false);
    setEditingPost(null);
    setView('home');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    notify('Signed out and session token revoked.');
  }, [notify]);

  const handleToggleBookmark = useCallback(
    (postId: string) => {
      setBookmarks((prev) => {
        const exists = prev.includes(postId);
        const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
        if (authClient.isAuthenticated()) {
          void authClient.saveBookmarks(next);
        } else {
          saveGuestBookmarks(next);
        }
        notify(exists ? 'Removed from bookmarks.' : 'Saved to bookmarks.');
        return next;
      });
    },
    [notify]
  );

  const handleJumpToDownload = useCallback(() => {
    setView((curr) => {
      if (curr !== 'home') {
        setTimeout(() => {
          document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
      }
      return 'home';
    });
  }, []);

  const handleReadDocs = useCallback(
    (postId?: string, headingId?: string) => {
      if (postId) setSelectedPostId(postId);
      if (headingId) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#${encodeURIComponent(headingId)}`
        );
      } else if (window.location.hash) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      }
      handleNavigate('docs');
      if (headingId) {
        setTimeout(() => {
          document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    },
    [handleNavigate]
  );

  const handleOpenExport = useCallback(() => {
    if (!isAdmin) {
      notify('Administrator privileges are required to export workspace data.');
      return;
    }
    setAdminTab('export');
    handleNavigate('admin');
  }, [isAdmin, notify, handleNavigate]);

  const handleNewPost = useCallback(() => {
    if (!isAdmin) {
      notify('Sign in as an administrator to create documentation posts.');
      return;
    }
    setEditingPost(null);
    setEditorOpen(true);
  }, [isAdmin, notify]);

  const handleEditPost = useCallback(
    (post: DocPost) => {
      if (!isAdmin) {
        notify('Sign in as an administrator to edit documentation posts.');
        return;
      }
      setEditingPost(post);
      setEditorOpen(true);
    },
    [isAdmin, notify]
  );

  const handleCloseEditor = useCallback(() => {
    setEditorOpen(false);
    setEditingPost(null);
  }, []);

  const handleSavePost = useCallback(
    async (input: SavePostInput): Promise<boolean> => {
      if (!isAdmin) return false;
      const res = input.id
        ? await docsClient.updatePost(input.id, input)
        : await docsClient.createPost(input);

      if (!res.ok || !res.data?.post) {
        notify(res.error ?? 'Could not save document.');
        return false;
      }

      const saved = res.data.post;
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
      });
      setEditorOpen(false);
      setEditingPost(null);
      notify(
        input.id
          ? `Saved "${saved.title}".`
          : saved.status === 'published'
          ? `Published "${saved.title}".`
          : `Created draft "${saved.title}".`
      );
      return true;
    },
    [isAdmin, notify]
  );

  const handlePostRestored = useCallback(
    (restored: DocPost) => {
      setPosts((prev) => prev.map((p) => (p.id === restored.id ? restored : p)));
      setEditingPost(restored);
      notify(`Restored snapshot for "${restored.title}".`);
    },
    [notify]
  );

  const handleDuplicatePost = useCallback(
    async (post: DocPost) => {
      if (!isAdmin) return;
      const res = await docsClient.duplicatePost(post.id);
      if (!res.ok || !res.data?.post) {
        notify(res.error ?? 'Could not duplicate document.');
        return;
      }
      setPosts((prev) => [...prev, res.data!.post]);
      notify(`Duplicated "${post.title}" as draft.`);
    },
    [isAdmin, notify]
  );

  const handleDeletePost = useCallback(
    async (postId: string) => {
      if (!isAdmin) return;
      const res = await docsClient.deletePost(postId);
      if (!res.ok) {
        notify(res.error ?? 'Could not delete document.');
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setBookmarks((prev) => prev.filter((id) => id !== postId));
      setSelectedPostId((curr) => (curr === postId ? null : curr));
      notify('Deleted documentation post.');
    },
    [isAdmin, notify]
  );

  const handleStatusChange = useCallback(
    async (postId: string, status: DocStatus) => {
      if (!isAdmin) return;
      const res = await docsClient.setPostStatus(postId, status);
      if (!res.ok || !res.data?.post) {
        notify(res.error ?? 'Could not update status.');
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.data!.post : p)));
      notify(`Updated status to ${status}.`);
    },
    [isAdmin, notify]
  );

  const handleToggleFeatured = useCallback(
    async (postId: string, featured: boolean) => {
      if (!isAdmin) return;
      const res = await docsClient.updatePost(postId, {
        featured,
        revisionNote: featured ? 'Marked as featured' : 'Removed from featured',
      });
      if (!res.ok || !res.data?.post) {
        notify(res.error ?? 'Could not update featured state.');
        return;
      }
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.data!.post : p)));
      notify(featured ? 'Marked post as featured.' : 'Removed post from featured.');
    },
    [isAdmin, notify]
  );

  const handleUpdateConfig = useCallback(
    async (nextConfig: SiteConfig) => {
      if (!isAdmin) return;
      const res = await docsClient.updateConfig(nextConfig);
      if (!res.ok || !res.data?.config) {
        notify(res.error ?? 'Could not update site settings.');
        return;
      }
      setConfig(res.data.config);
    },
    [isAdmin, notify]
  );

  const handleUpdateCategories = useCallback(
    async (nextCategories: DocCategory[]) => {
      if (!isAdmin) return;
      const res = await docsClient.updateCategories(nextCategories);
      if (!res.ok || !res.data?.categories) {
        notify(res.error ?? 'Could not update categories.');
        return;
      }
      setCategories(res.data.categories);
    },
    [isAdmin, notify]
  );

  const handleImportPosts = useCallback(
    async (
      incomingPosts: DocPost[],
      incomingCategories: DocCategory[] | undefined,
      mode: 'merge' | 'replace'
    ) => {
      if (!isAdmin) return;
      if (incomingCategories && incomingCategories.length > 0) {
        const mergedCats =
          mode === 'replace'
            ? incomingCategories
            : Array.from(
                new Map([...categories, ...incomingCategories].map((c) => [c.id, c])).values()
              );
        await handleUpdateCategories(mergedCats);
      }
      const res = await docsClient.importPosts(incomingPosts, mode);
      if (!res.ok || !res.data) {
        notify(res.error ?? 'Import failed.');
        return;
      }
      setPosts(res.data.posts);
      notify(`Imported ${res.data.count} documents.`);
    },
    [isAdmin, categories, handleUpdateCategories, notify]
  );

  const handleResetDefaults = useCallback(async () => {
    if (!isAdmin) return;
    const res = await docsClient.resetDefaults();
    if (!res.ok || !res.data) {
      notify(res.error ?? 'Could not initialize documentation.');
      return;
    }
    setPosts(res.data.posts);
    setCategories(res.data.categories);
    setConfig(res.data.config);
    setFeedbackMap(res.data.feedback ?? {});
    setNeedsSeed(false);
    setSelectedPostId(null);
    notify('Starter documentation saved to Firestore.');
  }, [isAdmin, notify]);

  const handleFeedbackUpdated = useCallback((postId: string, feedback: DocFeedback) => {
    setFeedbackMap((prev) => ({ ...prev, [postId]: feedback }));
  }, []);

  const nextOrder = useMemo(
    () => (posts.length === 0 ? 1 : Math.max(...posts.map((p) => p.order)) + 1),
    [posts]
  );

  const handleBrowseDocs = useCallback(() => handleNavigate('docs'), [handleNavigate]);
  const handleBackHome = useCallback(() => handleNavigate('home'), [handleNavigate]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--page)] text-[var(--text)]">
      <Navbar
        activeView={view}
        user={user}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenAuth}
        onOpenSearch={handleOpenSearch}
        onJumpToDownload={handleJumpToDownload}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNewPost={handleNewPost}
      />

      <main className="flex-1">
        <div key={view} className="lumina-view-enter">
          {view === 'home' && (
            <HomeView
              posts={posts}
              categories={categories}
              config={config}
              theme={theme}
              isAdmin={isAdmin}
              onReadDocs={handleReadDocs}
              onOpenAdmin={handleOpenAdminPosts}
              onOpenSearch={handleOpenSearch}
            />
          )}

          {view !== 'home' && (
            <Suspense fallback={<ViewSkeleton />}>
              {view === 'docs' && (
                <DocsView
                  posts={posts}
                  categories={categories}
                  feedbackMap={feedbackMap}
                  selectedPostId={selectedPostId}
                  config={config}
                  theme={theme}
                  isAdmin={isAdmin}
                  bookmarks={bookmarks}
                  onToggleBookmark={handleToggleBookmark}
                  onSelectPost={setSelectedPostId}
                  onEditPost={handleEditPost}
                  onFeedbackUpdated={handleFeedbackUpdated}
                  onNotify={notify}
                />
              )}

              {view === 'shortcuts' && <ShortcutsView />}

              {view === 'auth' && (
                <AuthView
                  initialMode={authMode}
                  onModeChange={setAuthMode}
                  onAuthenticated={handleAuthenticated}
                  onBrowseDocs={handleBrowseDocs}
                />
              )}

              {view === 'dashboard' &&
                (user ? (
                  <UserDashboardView
                    user={user}
                    posts={posts}
                    categories={categories}
                    bookmarks={bookmarks}
                    theme={theme}
                    onToggleTheme={handleToggleTheme}
                    onOpenDocs={handleReadDocs}
                    onOpenAdmin={handleOpenAdminPosts}
                    onOpenExport={handleOpenExport}
                    onNewPost={handleNewPost}
                    onToggleBookmark={handleToggleBookmark}
                    onUserUpdated={setUser}
                    onLogout={() => void handleLogout()}
                    onNotify={notify}
                  />
                ) : (
                  <AuthView
                    initialMode="login"
                    onModeChange={setAuthMode}
                    onAuthenticated={handleAuthenticated}
                    onBrowseDocs={handleBrowseDocs}
                  />
                ))}

              {view === 'admin' && (
                <AdminDashboard
                  user={user}
                  posts={posts}
                  categories={categories}
                  feedbackMap={feedbackMap}
                  config={config}
                  theme={theme}
                  activeTab={adminTab}
                  onTabChange={setAdminTab}
                  onRequireSignIn={handleOpenLogin}
                  onBackToHome={handleBackHome}
                  onNewPost={handleNewPost}
                  onEditPost={handleEditPost}
                  onDuplicatePost={(post) => void handleDuplicatePost(post)}
                  onDeletePost={(id) => void handleDeletePost(id)}
                  onStatusChange={(id, status) => void handleStatusChange(id, status)}
                  onToggleFeatured={(id, featured) => void handleToggleFeatured(id, featured)}
                  onViewPost={handleReadDocs}
                  onUpdateConfig={(cfg) => void handleUpdateConfig(cfg)}
                  onUpdateCategories={(cats) => void handleUpdateCategories(cats)}
                  onImportPosts={(p, c, m) => void handleImportPosts(p, c, m)}
                  onResetDefaults={() => void handleResetDefaults()}
                  onNotify={notify}
                  needsSeed={needsSeed}
                />
              )}
            </Suspense>
          )}
        </div>
      </main>

      <Footer
        config={config}
        isAuthenticated={isAuthenticated}
        isAdmin={isAdmin}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenLogin}
        onOpenExport={handleOpenExport}
      />

      {searchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            open={searchOpen}
            posts={posts}
            categories={categories}
            theme={theme}
            isAdmin={isAdmin}
            onClose={handleCloseSearch}
            onSelectPost={handleReadDocs}
            onOpenAdmin={handleOpenAdminPosts}
            onOpenExport={handleOpenExport}
            onToggleTheme={handleToggleTheme}
          />
        </Suspense>
      )}

      {isAdmin && editorOpen && (
        <Suspense fallback={null}>
          <PostEditorModal
            open={editorOpen}
            post={editingPost}
            categories={categories}
            defaultAuthor={user?.name ?? config.adminName}
            nextOrder={nextOrder}
            onSave={handleSavePost}
            onPostRestored={handlePostRestored}
            onClose={handleCloseEditor}
          />
        </Suspense>
      )}

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print lumina-popover-enter fixed bottom-5 right-5 z-50 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--text)] shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
