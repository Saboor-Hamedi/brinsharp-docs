import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthView } from './components/AuthView';
import { DocsView } from './components/DocsView';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { PostEditorModal } from './components/PostEditorModal';
import { OfflineIndicator } from './components/PWAControls';
import { SearchModal } from './components/SearchModal';
import { ShortcutsView } from './components/ShortcutsView';
import { UserDashboardView } from './components/UserDashboardView';
import {
  loadCurrentUser,
  loadUserBookmarks,
  logoutAccount,
  saveUserBookmarks,
} from './lib/auth';
import {
  applyThemeToDom,
  loadCategories,
  loadPosts,
  loadSiteConfig,
  loadThemePreference,
  resetAllStorage,
  saveCategories,
  savePosts,
  saveSiteConfig,
  saveThemePreference,
} from './lib/storage';
import {
  AdminTab,
  AuthMode,
  DocCategory,
  DocPost,
  DocStatus,
  SafeUser,
  SiteConfig,
  ThemeMode,
  ViewMode,
} from './types/docs';

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [adminTab, setAdminTab] = useState<AdminTab>('posts');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [user, setUser] = useState<SafeUser | null>(() => loadCurrentUser());
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadUserBookmarks(loadCurrentUser()?.id ?? null)
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemePreference());
  const [posts, setPosts] = useState<DocPost[]>(() => loadPosts());
  const [categories, setCategories] = useState<DocCategory[]>(() => loadCategories());
  const [config, setConfig] = useState<SiteConfig>(() => loadSiteConfig());
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<DocPost | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const isInitialThemeRef = useRef(true);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    applyThemeToDom(theme, !isInitialThemeRef.current);
    isInitialThemeRef.current = false;
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    savePosts(posts);
  }, [posts]);

  useEffect(() => {
    saveCategories(categories);
  }, [categories]);

  useEffect(() => {
    saveSiteConfig(config);
  }, [config]);

  useEffect(() => {
    saveUserBookmarks(user?.id ?? null, bookmarks);
  }, [user?.id, bookmarks]);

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

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNavigate = (nextView: ViewMode) => {
    if (nextView === 'dashboard' && !user) {
      setAuthMode('login');
      setView('auth');
    } else {
      setView(nextView);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenAuth = (mode: AuthMode) => {
    setAuthMode(mode);
    handleNavigate('auth');
  };

  const handleAuthenticated = (signedInUser: SafeUser, mode: AuthMode) => {
    setUser(signedInUser);
    setBookmarks(loadUserBookmarks(signedInUser.id));
    setView('dashboard');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    notify(
      mode === 'register'
        ? `Welcome to Lumina, ${signedInUser.name}!`
        : `Welcome back, ${signedInUser.name}.`
    );
  };

  const handleLogout = () => {
    logoutAccount();
    setUser(null);
    setBookmarks(loadUserBookmarks(null));
    setView('home');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    notify('Signed out.');
  };

  const handleToggleBookmark = (postId: string) => {
    setBookmarks((prev) => {
      const exists = prev.includes(postId);
      const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
      notify(exists ? 'Removed from bookmarks.' : 'Saved to bookmarks.');
      return next;
    });
  };

  const handleJumpToDownload = () => {
    if (view !== 'home') {
      setView('home');
      setTimeout(() => {
        document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleReadDocs = (postId?: string) => {
    if (postId) setSelectedPostId(postId);
    handleNavigate('docs');
  };

  const handleOpenExport = () => {
    setAdminTab('export');
    handleNavigate('admin');
  };

  const handleNewPost = () => {
    setEditingPost(null);
    setEditorOpen(true);
  };

  const handleEditPost = (post: DocPost) => {
    setEditingPost(post);
    setEditorOpen(true);
  };

  const handleSavePost = (saved: DocPost) => {
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [...prev, saved];
    });
    setEditorOpen(false);
    setEditingPost(null);
    notify(editingPost ? `Saved "${saved.title}".` : `Created "${saved.title}".`);
  };

  const handleDuplicatePost = (post: DocPost) => {
    const now = new Date().toISOString();
    const copy: DocPost = {
      ...post,
      id: `post-${crypto.randomUUID()}`,
      slug: `${post.slug}-copy`,
      title: `${post.title} (Copy)`,
      status: 'draft',
      order: posts.length + 1,
      featured: false,
      createdAt: now,
      updatedAt: now,
    };
    setPosts((prev) => [...prev, copy]);
    notify(`Duplicated "${post.title}" as draft.`);
  };

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setBookmarks((prev) => prev.filter((id) => id !== postId));
    if (selectedPostId === postId) setSelectedPostId(null);
    notify('Deleted documentation post.');
  };

  const handleStatusChange = (postId: string, status: DocStatus) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, status, updatedAt: new Date().toISOString() }
          : p
      )
    );
    notify(`Updated status to ${status}.`);
  };

  const handleImportPosts = (
    incomingPosts: DocPost[],
    incomingCategories: DocCategory[] | undefined,
    mode: 'merge' | 'replace'
  ) => {
    if (incomingCategories && incomingCategories.length > 0) {
      if (mode === 'replace') {
        setCategories(incomingCategories);
      } else {
        setCategories((prev) => {
          const map = new Map(prev.map((c) => [c.id, c]));
          for (const cat of incomingCategories) {
            if (!map.has(cat.id)) map.set(cat.id, cat);
          }
          return Array.from(map.values());
        });
      }
    }

    if (mode === 'replace') {
      setPosts(incomingPosts);
    } else {
      setPosts((prev) => {
        const map = new Map(prev.map((p) => [p.id, p]));
        for (const p of incomingPosts) {
          map.set(p.id, p);
        }
        return Array.from(map.values());
      });
    }
  };

  const handleResetDefaults = () => {
    const reset = resetAllStorage();
    setPosts(reset.posts);
    setCategories(reset.categories);
    setConfig(reset.config);
    setSelectedPostId(null);
    setAdminUnlocked(false);
  };

  const nextOrder =
    posts.length === 0 ? 1 : Math.max(...posts.map((p) => p.order)) + 1;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--page)] text-[var(--text)]">
      <Navbar
        activeView={view}
        user={user}
        onNavigate={handleNavigate}
        onOpenAuth={handleOpenAuth}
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
              onReadDocs={handleReadDocs}
              onOpenAdmin={() => {
                setAdminTab('posts');
                handleNavigate('admin');
              }}
              onOpenSearch={() => setSearchOpen(true)}
            />
          )}

          {view === 'docs' && (
            <DocsView
              posts={posts}
              categories={categories}
              selectedPostId={selectedPostId}
              config={config}
              theme={theme}
              bookmarks={bookmarks}
              onToggleBookmark={handleToggleBookmark}
              onSelectPost={setSelectedPostId}
              onEditPost={handleEditPost}
            />
          )}

          {view === 'shortcuts' && <ShortcutsView />}

          {view === 'auth' && (
            <AuthView
              initialMode={authMode}
              onModeChange={setAuthMode}
              onAuthenticated={handleAuthenticated}
              onBrowseDocs={() => handleNavigate('docs')}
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
                onOpenAdmin={() => {
                  setAdminTab('posts');
                  handleNavigate('admin');
                }}
                onOpenExport={handleOpenExport}
                onNewPost={handleNewPost}
                onToggleBookmark={handleToggleBookmark}
                onUserUpdated={setUser}
                onLogout={handleLogout}
                onNotify={notify}
              />
            ) : (
              <AuthView
                initialMode="login"
                onModeChange={setAuthMode}
                onAuthenticated={handleAuthenticated}
                onBrowseDocs={() => handleNavigate('docs')}
              />
            ))}

          {view === 'admin' && (
            <AdminDashboard
              posts={posts}
              categories={categories}
              config={config}
              theme={theme}
              activeTab={adminTab}
              isUnlocked={adminUnlocked}
              onUnlock={() => setAdminUnlocked(true)}
              onLock={() => setAdminUnlocked(false)}
              onTabChange={setAdminTab}
              onNewPost={handleNewPost}
              onEditPost={handleEditPost}
              onDuplicatePost={handleDuplicatePost}
              onDeletePost={handleDeletePost}
              onStatusChange={handleStatusChange}
              onViewPost={handleReadDocs}
              onUpdateConfig={setConfig}
              onUpdateCategories={setCategories}
              onImportPosts={handleImportPosts}
              onResetDefaults={handleResetDefaults}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      <Footer
        config={config}
        onNavigate={handleNavigate}
        onOpenExport={handleOpenExport}
      />

      <SearchModal
        open={searchOpen}
        posts={posts}
        categories={categories}
        theme={theme}
        onClose={() => setSearchOpen(false)}
        onSelectPost={handleReadDocs}
        onOpenAdmin={() => {
          setAdminTab('posts');
          handleNavigate('admin');
        }}
        onOpenExport={handleOpenExport}
        onToggleTheme={handleToggleTheme}
      />

      <PostEditorModal
        open={editorOpen}
        post={editingPost}
        categories={categories}
        defaultAuthor={user?.name ?? config.adminName}
        nextOrder={nextOrder}
        onSave={handleSavePost}
        onClose={() => {
          setEditorOpen(false);
          setEditingPost(null);
        }}
      />

      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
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
