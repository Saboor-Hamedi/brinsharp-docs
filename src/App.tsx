import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocsLoadBanner, ViewSkeleton } from './components/AppStatusBanners';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/PWAControls';
import type { SavePostInput } from './components/PostEditorModal';
import { DEFAULT_SITE_CONFIG } from './data/seedMeta';
import { useDocumentSeo } from './hooks/useDocumentSeo';
import { authClient, loadGuestBookmarks, saveGuestBookmarks } from './lib/auth';
import { docsClient } from './lib/docsApi';
import { parseRoute, pushRoute } from './lib/router';
import { applyThemeToDom, loadThemePreference, saveThemePreference } from './lib/storage';
import type {
  AdminTab, AuthMode, DocCategory, DocFeedback, DocPost,
  DocStatus, SafeUser, SiteConfig, ThemeMode, ViewMode,
} from './types/docs';

// Code-split secondary views and heavy modals to keep initial Home load featherlight
const DocsView = lazy(() => import('./components/DocsView').then((m) => ({ default: m.DocsView })));
const ShortcutsView = lazy(() => import('./components/ShortcutsView').then((m) => ({ default: m.ShortcutsView })));
const AuthView = lazy(() => import('./components/AuthView').then((m) => ({ default: m.AuthView })));
const UserDashboardView = lazy(() => import('./components/UserDashboardView').then((m) => ({ default: m.UserDashboardView })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const SearchModal = lazy(() => import('./components/SearchModal').then((m) => ({ default: m.SearchModal })));
const PostEditorModal = lazy(() => import('./components/PostEditorModal').then((m) => ({ default: m.PostEditorModal })));
export default function App() {
  const initialRoute = useMemo(() => parseRoute(), []);
  const [view, setView] = useState<ViewMode>(initialRoute.view);
  const [adminTab, setAdminTab] = useState<AdminTab>('posts');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [user, setUser] = useState<SafeUser | null>(() => authClient.getUser());
  const [authReady, setAuthReady] = useState(() => authClient.isReady());
  const [bookmarks, setBookmarks] = useState<string[]>(() => loadGuestBookmarks());
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [posts, setPosts] = useState<DocPost[]>([]);
  const [categories, setCategories] = useState<DocCategory[]>([]);
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, DocFeedback>>({});
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<DocPost | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [needsSeed, setNeedsSeed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryingDocs, setRetryingDocs] = useState(false);
  const [syncingBrain, setSyncingBrain] = useState(false);
  const isInitialThemeRef = useRef(true);
  const pendingSlugRef = useRef<string | null>(initialRoute.docSlug);

  const isAdmin = user?.accessRole === 'admin';
  const isAuthenticated = Boolean(user);

  const notify = useCallback((message: string) => setToast(message), []);

  const refreshDocs = useCallback(
    async (force = false) => {
      if (force) setRetryingDocs(true);
      try {
        const res = await docsClient.fetchDocs({ force });
        if (!res.ok || !res.data) {
          if (res.error) setLoadError(res.error);
          return;
        }
        setPosts(res.data.posts);
        setCategories(res.data.categories);
        setConfig(res.data.config);
        setFeedbackMap(res.data.feedback ?? {});
        setNeedsSeed(Boolean(res.data.needsSeed));
        setLoadError(res.data.loadError ?? null);

        if (pendingSlugRef.current) {
          const slug = pendingSlugRef.current;
          pendingSlugRef.current = null;
          const match = res.data.posts.find((p) => p.slug === slug);
          if (match) {
            setSelectedPostId(match.id);
            setView('docs');
          }
        }
      } finally {
        if (force) setRetryingDocs(false);
      }
    },
    []
  );

  useEffect(
    () =>
      authClient.subscribe((nextUser, nextBookmarks, ready) => {
        setUser(nextUser);
        setBookmarks(nextBookmarks);
        setAuthReady(ready);
      }),
    []
  );

  useEffect(() => {
    void refreshDocs();
  }, [isAdmin, refreshDocs]);

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRoute();
      setView(parsed.view);
      if (parsed.docSlug) {
        const match = posts.find((p) => p.slug === parsed.docSlug);
        if (match) setSelectedPostId(match.id);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [posts]);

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
    if (!authReady) return;
    if (view === 'dashboard' && !user) {
      setAuthMode('login');
      setView('auth');
      pushRoute('auth', { replace: true });
    } else if (view === 'admin' && !isAdmin) {
      const target: ViewMode = user ? 'dashboard' : 'auth';
      if (!user) setAuthMode('login');
      setView(target);
      pushRoute(target, { replace: true });
    } else if (view === 'auth' && user) {
      setView('dashboard');
      pushRoute('dashboard', { replace: true });
    }
  }, [authReady, view, user, isAdmin]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenSearch = useCallback(() => setSearchOpen(true), []);
  const handleCloseSearch = useCallback(() => setSearchOpen(false), []);

  const handleSelectPost = useCallback(
    (postId: string, hash = '') => {
      setSelectedPostId(postId);
      const found = posts.find((p) => p.id === postId);
      pushRoute('docs', { docSlug: found?.slug ?? null, hash });
    },
    [posts]
  );

  const handleNavigate = useCallback(
    (nextView: ViewMode) => {
      if (nextView === 'dashboard' && !user) {
        setAuthMode('login');
        setView('auth');
        pushRoute('auth');
      } else if (nextView === 'admin' && !isAdmin) {
        if (!user) {
          setAuthMode('login');
          setView('auth');
          pushRoute('auth');
          notify('Sign in as an administrator to access the Admin Console.');
        } else {
          notify('Administrator privileges are required to open Admin.');
        }
        return;
      } else {
        setView(nextView);
        const docSlug =
          nextView === 'docs' ? posts.find((p) => p.id === selectedPostId)?.slug ?? null : null;
        pushRoute(nextView, { docSlug });
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [user, isAdmin, notify, posts, selectedPostId]
  );

  const handleOpenAuth = useCallback((mode: AuthMode) => {
    setAuthMode(mode);
    setView('auth');
    pushRoute('auth');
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
      const targetView: ViewMode =
        signedInUser.accessRole === 'admin' && mode === 'register' ? 'admin' : 'dashboard';
      setView(targetView);
      pushRoute(targetView, { replace: true });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      notify(`Welcome back, ${signedInUser.name}.`);
    },
    [notify]
  );

  const handleLogout = useCallback(async () => {
    await authClient.logout();
    setBookmarks(loadGuestBookmarks());
    setEditorOpen(false);
    setEditingPost(null);
    setView('home');
    pushRoute('home');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    notify('Signed out of Brinsharp.');
  }, [notify]);

  const handleToggleBookmark = useCallback(
    (postId: string) => {
      setBookmarks((prev) => {
        const exists = prev.includes(postId);
        const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
        if (authClient.isAuthenticated()) void authClient.saveBookmarks(next);
        else saveGuestBookmarks(next);
        notify(exists ? 'Removed from bookmarks.' : 'Saved to bookmarks.');
        return next;
      });
    },
    [notify]
  );

  const handleReadDocs = useCallback(
    (postId?: string, headingId?: string) => {
      const targetId = postId ?? selectedPostId;
      if (targetId) setSelectedPostId(targetId);
      const found = targetId ? posts.find((p) => p.id === targetId) : undefined;
      setView('docs');
      pushRoute('docs', {
        docSlug: found?.slug ?? null,
        hash: headingId ? encodeURIComponent(headingId) : '',
      });
      if (headingId) {
        setTimeout(() => {
          document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    },
    [posts, selectedPostId]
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

  const handleReorderPosts = useCallback(
    async (updates: Array<{ id: string; order: number; categoryId?: string }>) => {
      if (!isAdmin) return;
      const updateMap = new Map(updates.map((u) => [u.id, u]));
      setPosts((prev) =>
        prev
          .map((p) => {
            const next = updateMap.get(p.id);
            if (!next) return p;
            return {
              ...p,
              order: next.order,
              categoryId: next.categoryId ?? p.categoryId,
            };
          })
          .sort((a, b) => a.order - b.order)
      );
      const res = await docsClient.reorderPosts(updates);
      if (!res.ok || !res.data) {
        notify(res.error ?? 'Could not save order.');
        void refreshDocs(true);
        return;
      }
      setPosts(res.data.posts);
      notify('Order & section saved.');
    },
    [isAdmin, notify, refreshDocs]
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
      notify('Site settings saved.');
    },
    [isAdmin, notify]
  );

  const handleUpdateCategories = useCallback(
    async (nextCategories: DocCategory[]) => {
      if (!isAdmin) return;
      const sorted = [...nextCategories].sort((a, b) => a.order - b.order);
      const prev = categories;
      setCategories(sorted);
      const res = await docsClient.updateCategories(sorted);
      if (!res.ok || !res.data?.categories) {
        setCategories(prev);
        notify(res.error ?? 'Could not update sections.');
        return;
      }
      setCategories(res.data.categories);
      notify('Sections saved.');
    },
    [isAdmin, categories, notify]
  );

  const handleCreateCategoryInline = useCallback(
    async (name: string): Promise<DocCategory | null> => {
      if (!isAdmin) return null;
      const trimmed = name.trim();
      if (trimmed.length < 2) return null;
      const id = trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
      if (!id) return null;
      const existing = categories.find((c) => c.id === id);
      if (existing) return existing;
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.order), 0);
      const nextCat: DocCategory = {
        id,
        name: trimmed.slice(0, 60),
        description: '',
        order: maxOrder + 1,
      };
      const res = await docsClient.updateCategories([...categories, nextCat]);
      if (!res.ok || !res.data) {
        notify(res.error ?? 'Could not create section.');
        return null;
      }
      setCategories(res.data.categories);
      notify(`Created section "${nextCat.name}".`);
      return res.data.categories.find((c) => c.id === id) ?? nextCat;
    },
    [isAdmin, categories, notify]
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
    if (!isAdmin || syncingBrain) return;
    setSyncingBrain(true);
    try {
      const res = await docsClient.syncFromGitHubBrain((msg) => setToast(msg));
      if (!res.ok || !res.data) {
        notify(res.error ?? 'Could not sync documentation from GitHub brain/.');
        return;
      }
      setPosts(res.data.posts);
      setCategories(res.data.categories);
      setConfig(res.data.config);
      setFeedbackMap(res.data.feedback ?? {});
      setNeedsSeed(false);
      setLoadError(null);
      setSelectedPostId(null);
      const r = res.data.syncResult;
      notify(r ? `Synced ${r.syncedPosts} guides from brain/${r.removedPosts > 0 ? ` (removed ${r.removedPosts} stale)` : ''}.` : 'Synced docs from GitHub brain/.');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      notify(raw.includes('permission') || raw.includes('Missing or insufficient') ? 'Firestore permissions denied writing docs. Check deployed rules.' : 'Could not sync documentation from GitHub brain/.');
    } finally {
      setSyncingBrain(false);
    }
  }, [isAdmin, syncingBrain, notify]);

  const handleFeedbackUpdated = useCallback((postId: string, feedback: DocFeedback) => {
    setFeedbackMap((prev) => ({ ...prev, [postId]: feedback }));
  }, []);

  const activePost = useMemo(
    () => (selectedPostId ? posts.find((p) => p.id === selectedPostId) ?? null : null),
    [posts, selectedPostId]
  );
  useDocumentSeo({ view, activePost, categories, config });
  const nextOrder = useMemo(
    () => (posts.length === 0 ? 1 : Math.max(...posts.map((p) => p.order)) + 1),
    [posts]
  );

  const handleBrowseDocs = useCallback(() => handleNavigate('docs'), [handleNavigate]);
  const handleBackHome = useCallback(() => handleNavigate('home'), [handleNavigate]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--page)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-[var(--signal)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to content
      </a>

      <Navbar
        activeView={view}
        user={user}
        authReady={authReady}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenAuth}
        onOpenSearch={handleOpenSearch}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNewPost={handleNewPost}
        onLogout={handleLogout}
      />

      {loadError && (
        <DocsLoadBanner
          message={loadError}
          retrying={retryingDocs}
          onRetry={() => void refreshDocs(true)}
        />
      )}

      <main id="main-content" className="flex-1">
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
                  isAuthenticated={isAuthenticated}
                  bookmarks={bookmarks}
                  onToggleBookmark={handleToggleBookmark}
                  onSelectPost={handleSelectPost}
                  onEditPost={handleEditPost}
                  onFeedbackUpdated={handleFeedbackUpdated}
                  onRequireSignIn={handleOpenLogin}
                  onNotify={notify}
                />
              )}

              {view === 'shortcuts' && <ShortcutsView />}

              {view === 'auth' &&
                (!authReady || user ? (
                  <ViewSkeleton />
                ) : (
                  <AuthView
                    initialMode={authMode}
                    user={user}
                    onModeChange={setAuthMode}
                    onAuthenticated={handleAuthenticated}
                    onLogout={() => void handleLogout()}
                    onGoHome={handleBackHome}
                    onGoDashboard={() => handleNavigate('dashboard')}
                    onBrowseDocs={handleBrowseDocs}
                  />
                ))}

              {view === 'dashboard' &&
                (!authReady ? (
                  <ViewSkeleton />
                ) : user ? (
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
                    user={user}
                    onModeChange={setAuthMode}
                    onAuthenticated={handleAuthenticated}
                    onLogout={() => void handleLogout()}
                    onGoHome={handleBackHome}
                    onGoDashboard={() => handleNavigate('dashboard')}
                    onBrowseDocs={handleBrowseDocs}
                  />
                ))}

              {view === 'admin' &&
                (!authReady ? (
                  <ViewSkeleton />
                ) : (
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
                    onReorderPosts={(updates) => void handleReorderPosts(updates)}
                    onViewPost={handleReadDocs}
                    onUpdateConfig={(cfg) => void handleUpdateConfig(cfg)}
                    onUpdateCategories={(cats) => void handleUpdateCategories(cats)}
                    onImportPosts={(p, c, m) => void handleImportPosts(p, c, m)}
                    onResetDefaults={() => void handleResetDefaults()}
                    onNotify={notify}
                    needsSeed={needsSeed}
                    syncingBrain={syncingBrain}
                  />
                ))}
            </Suspense>
          )}
        </div>
      </main>

      {view !== 'auth' && (
        <Footer
          config={config}
          isAuthenticated={isAuthenticated}
          isAdmin={isAdmin}
          onNavigate={handleNavigate}
          onOpenAuth={handleOpenLogin}
          onOpenExport={handleOpenExport}
        />
      )}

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
            onCreateCategory={handleCreateCategoryInline}
            onPostRestored={handlePostRestored}
            onNotify={notify}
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
