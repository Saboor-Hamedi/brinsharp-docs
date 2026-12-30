import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { ServerAuthEngine, type UserAccessRole } from './server/authEngine.ts';
import { AuditLogStore, type AuditCategory } from './server/auditStore.ts';
import { ServerDocsStore } from './server/docsStore.ts';
import { LocalTrigramSearchIndex } from './server/searchIndex.ts';
import { SupabaseAdapter } from './server/supabaseAdapter.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type AuthenticatedRequest = Request & {
  auth?: {
    userId: string;
    userName: string;
    accessRole: UserAccessRole;
    jti: string;
    exp: number;
    tv: number;
    sub: string;
    role: UserAccessRole;
    iat: number;
  };
};

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress ?? 'unknown';
}

function getSessionCtx(req: Request) {
  return {
    ip: getClientIp(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
  };
}

async function startServer() {
  const app = express();
  const authEngine = new ServerAuthEngine(process.cwd());
  const auditStore = new AuditLogStore(process.cwd());
  const docsStore = new ServerDocsStore(process.cwd());
  const searchIndex = new LocalTrigramSearchIndex();
  const supabase = new SupabaseAdapter();
  const feedbackHits = new Map<string, number>();

  const recordAudit = (entry: Parameters<AuditLogStore['record']>[0]) => {
    auditStore.record(entry);
    if (supabase.isConfigured()) {
      void supabase.insertAuditEvent(entry);
    }
  };

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (never set X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Allow larger payloads strictly on admin docs/import endpoints
  app.use(['/api/admin/posts', '/api/admin/import'], express.json({ limit: '2mb' }));
  app.use(express.json({ limit: '64kb' }));

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    const verified = authEngine.verifyToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.auth = {
      ...verified.payload,
      userId: verified.user.id,
      userName: verified.user.name,
      accessRole: verified.user.accessRole,
    };
    next();
  };

  const requireRole =
    (role: UserAccessRole) =>
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (req.auth.accessRole !== role) {
        res.status(403).json({ error: 'Administrator privileges required.' });
        return;
      }
      next();
    };

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ── Public Docs & Reader Feedback ──────────────────────────────────
  app.get('/api/docs', (req, res) => {
    const verified = authEngine.verifyToken(extractBearerToken(req));
    const isAdmin = verified?.user.accessRole === 'admin';
    res.json(docsStore.getPublicPayload(Boolean(isAdmin)));
  });

  // Hybrid trigram + full-text search (Supabase pg_trgm RPC when configured, local trigram index otherwise)
  app.get('/api/docs/search', async (req, res) => {
    const verified = authEngine.verifyToken(extractBearerToken(req));
    const isAdmin = verified?.user.accessRole === 'admin';
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
    const categoryId = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 64) : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().slice(0, 32) : '';
    const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 20;
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.round(rawLimit))) : 20;

    if (supabase.isConfigured()) {
      const remote = await supabase.searchDocs({
        query: q,
        categoryId: categoryId || undefined,
        tag: tag || undefined,
        includeUnpublished: Boolean(isAdmin),
        limit,
      });
      if (remote) {
        res.json(remote);
        return;
      }
    }

    const snapshot = docsStore.getSearchSnapshot();
    const localResult = searchIndex.search(snapshot.posts, snapshot.categories, {
      query: q,
      categoryId: categoryId || undefined,
      tag: tag || undefined,
      includeUnpublished: Boolean(isAdmin),
      limit,
    });
    res.json(localResult);
  });

  app.post('/api/docs/:id/feedback', (req, res) => {
    const postId = String(req.params.id);
    const ip = getClientIp(req);
    const key = `${ip}:${postId}`;
    const last = feedbackHits.get(key) ?? 0;
    if (Date.now() - last < 4_000) {
      res.status(429).json({ error: 'Please wait a moment before sending feedback again.' });
      return;
    }
    const helpful = Boolean(req.body?.helpful);
    const result = docsStore.recordFeedback(postId, helpful);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    if (supabase.isConfigured()) void supabase.recordFeedback(postId, helpful);
    feedbackHits.set(key, Date.now());
    if (feedbackHits.size > 1000) feedbackHits.clear();
    res.json({ feedback: result.data });
  });

  // ── Authentication & Session Management ────────────────────────────
  app.get('/api/auth/status', (_req, res) => {
    res.json(authEngine.getStatus());
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const ip = getClientIp(req);
      const result = await authEngine.register(req.body ?? {}, ip, getSessionCtx(req));
      if (!result.ok) {
        if (result.retryAfterSec) res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(result.status).json({ error: result.error, retryAfterSec: result.retryAfterSec });
        return;
      }
      auditStore.record({
        category: 'auth',
        action: 'register',
        actorId: result.data!.user.id,
        actorName: result.data!.user.name,
        target: result.data!.user.email,
        summary: `Account created (${result.data!.user.accessRole})`,
        ip,
      });
      res.status(result.status).json(result.data);
    } catch {
      res.status(500).json({ error: 'Unable to complete registration.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const ip = getClientIp(req);
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : '';
      const result = await authEngine.login(req.body ?? {}, ip, getSessionCtx(req));
      if (!result.ok) {
        if (result.status === 401 || result.status === 429) {
          auditStore.record({
            category: 'auth',
            action: 'login_failed',
            actorName: email || 'Unknown',
            target: email,
            summary: result.status === 429 ? 'Sign-in locked out after repeated failures' : 'Failed sign-in attempt',
            ip,
          });
        }
        if (result.retryAfterSec) res.setHeader('Retry-After', String(result.retryAfterSec));
        res.status(result.status).json({ error: result.error, retryAfterSec: result.retryAfterSec });
        return;
      }
      auditStore.record({
        category: 'auth',
        action: 'login_success',
        actorId: result.data!.user.id,
        actorName: result.data!.user.name,
        target: result.data!.user.email,
        summary: 'Signed in with verified session',
        ip,
      });
      res.status(result.status).json(result.data);
    } catch {
      res.status(500).json({ error: 'Unable to complete sign in.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.auth) {
      authEngine.logout(req.auth);
      auditStore.record({
        category: 'auth',
        action: 'logout',
        actorId: req.auth.userId,
        actorName: req.auth.userName,
        summary: 'Signed out and revoked session token',
        ip: getClientIp(req),
      });
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const verified = authEngine.verifyToken(extractBearerToken(req));
    if (!verified) {
      res.status(401).json({ error: 'Session expired.' });
      return;
    }
    res.json(authEngine.getSessionInfo(verified.user));
  });

  app.get('/api/auth/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessions = authEngine.listUserSessions(req.auth!.userId, req.auth!.jti);
    res.json({ sessions });
  });

  app.delete('/api/auth/sessions/:jti', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = authEngine.revokeUserSession(req.auth!.userId, String(req.params.jti));
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    auditStore.record({
      category: 'auth',
      action: 'session_revoked',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      summary: 'Revoked an active session',
      ip: getClientIp(req),
    });
    res.json(result.data);
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = authEngine.updateProfile(req.auth!.userId, req.body ?? {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ user: result.data });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const result = await authEngine.changePassword(
        req.auth!.userId,
        body.currentPassword,
        body.newPassword,
        req.auth!,
        getSessionCtx(req)
      );
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      auditStore.record({
        category: 'auth',
        action: 'password_changed',
        actorId: req.auth!.userId,
        actorName: req.auth!.userName,
        summary: 'Rotated password and invalidated older sessions',
        ip: getClientIp(req),
      });
      res.json(result.data);
    } catch {
      res.status(500).json({ error: 'Unable to update password.' });
    }
  });

  app.post('/api/auth/claim-admin', requireAuth, (req: AuthenticatedRequest, res) => {
    const ip = getClientIp(req);
    const result = authEngine.claimAdmin(req.auth!.userId, req.body?.setupCode, ip, getSessionCtx(req));
    if (!result.ok) {
      if (result.retryAfterSec) res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(result.status).json({ error: result.error, retryAfterSec: result.retryAfterSec });
      return;
    }
    auditStore.record({
      category: 'auth',
      action: 'admin_claimed',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      summary: 'Elevated account to administrator role',
      ip,
    });
    res.json(result.data);
  });

  app.put('/api/auth/bookmarks', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = authEngine.setBookmarks(req.auth!.userId, req.body?.bookmarks);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ bookmarks: result.data });
  });

  // ── Admin User & Audit Management ──────────────────────────────────
  const adminOnly = [requireAuth, requireRole('admin')];

  app.get('/api/admin/users', ...adminOnly, (_req, res) => {
    res.json({ users: authEngine.listUsers() });
  });

  app.patch('/api/admin/users/:id/role', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = authEngine.updateUserRole(req.auth!.userId, String(req.params.id), req.body?.accessRole);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    auditStore.record({
      category: 'auth',
      action: 'role_changed',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.email,
      summary: `Changed role to ${result.data!.accessRole}`,
      ip: getClientIp(req),
    });
    res.json({ user: result.data });
  });

  app.delete('/api/admin/users/:id', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const targetName = authEngine.getUserName(String(req.params.id));
    const result = authEngine.deleteUser(req.auth!.userId, String(req.params.id));
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    auditStore.record({
      category: 'auth',
      action: 'user_deleted',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: targetName,
      summary: 'Removed user account',
      ip: getClientIp(req),
    });
    res.json(result.data);
  });

  app.get('/api/admin/audit', ...adminOnly, (req, res) => {
    const cat = req.query.category === 'auth' || req.query.category === 'content'
      ? (req.query.category as AuditCategory)
      : undefined;
    const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 120;
    res.json({ events: auditStore.list({ category: cat, limit: Number.isFinite(limit) ? limit : 120 }) });
  });

  // ── Admin Documentation CMS & Revisions ────────────────────────────
  app.post('/api/admin/posts', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.createPost(req.body ?? {}, req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) {
      void supabase.upsertPost(result.data!);
      const latestRev = docsStore.listRevisions(result.data!.id)[0];
      if (latestRev) void supabase.insertRevision(latestRev);
    }
    recordAudit({
      category: 'content',
      action: result.data!.status === 'published' ? 'post_published' : 'post_created',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary: `Created ${result.data!.status} document`,
      ip: getClientIp(req),
    });
    res.status(result.status).json({ post: result.data });
  });

  app.put('/api/admin/posts/:id', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.updatePost(String(req.params.id), req.body ?? {}, req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) {
      void supabase.upsertPost(result.data!);
      const latestRev = docsStore.listRevisions(result.data!.id)[0];
      if (latestRev) void supabase.insertRevision(latestRev);
    }
    recordAudit({
      category: 'content',
      action: 'post_updated',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary:
        typeof req.body?.revisionNote === 'string' && req.body.revisionNote.trim()
          ? req.body.revisionNote.trim().slice(0, 140)
          : `Updated document (${result.data!.status})`,
      ip: getClientIp(req),
    });
    res.json({ post: result.data });
  });

  app.patch('/api/admin/posts/:id/status', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.setPostStatus(String(req.params.id), req.body?.status, req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) void supabase.upsertPost(result.data!);
    recordAudit({
      category: 'content',
      action: result.data!.status === 'published' ? 'post_published' : 'post_status_changed',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary: `Status set to ${result.data!.status}`,
      ip: getClientIp(req),
    });
    res.json({ post: result.data });
  });

  app.post('/api/admin/posts/:id/duplicate', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.duplicatePost(String(req.params.id), req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) void supabase.upsertPost(result.data!);
    recordAudit({
      category: 'content',
      action: 'post_duplicated',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary: 'Duplicated document as draft',
      ip: getClientIp(req),
    });
    res.status(result.status).json({ post: result.data });
  });

  app.delete('/api/admin/posts/:id', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.deletePost(String(req.params.id));
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) void supabase.deletePost(result.data!.deletedId);
    recordAudit({
      category: 'content',
      action: 'post_deleted',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary: 'Deleted document and its revisions',
      ip: getClientIp(req),
    });
    res.json({ deletedId: result.data!.deletedId });
  });

  app.get('/api/admin/posts/:id/revisions', ...adminOnly, (req, res) => {
    res.json({ revisions: docsStore.listRevisions(String(req.params.id)) });
  });

  app.post('/api/admin/posts/:id/revisions/:revId/restore', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.restoreRevision(String(req.params.id), String(req.params.revId), req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) void supabase.upsertPost(result.data!);
    recordAudit({
      category: 'content',
      action: 'revision_restored',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.title,
      summary: 'Restored document from revision history',
      ip: getClientIp(req),
    });
    res.json({ post: result.data });
  });

  app.put('/api/admin/categories', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.updateCategories(req.body?.categories);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) void supabase.upsertCategories(result.data!);
    recordAudit({
      category: 'content',
      action: 'categories_updated',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      summary: `Updated categories (${result.data!.length})`,
      ip: getClientIp(req),
    });
    res.json({ categories: result.data });
  });

  app.put('/api/admin/config', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const result = docsStore.updateConfig(req.body ?? {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    auditStore.record({
      category: 'content',
      action: 'config_updated',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      target: result.data!.siteName,
      summary: 'Updated site configuration',
      ip: getClientIp(req),
    });
    res.json({ config: result.data });
  });

  app.post('/api/admin/import', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const result = docsStore.importPosts(req.body?.posts, mode, req.auth!.userName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    searchIndex.invalidate();
    if (supabase.isConfigured()) {
      for (const p of result.data!.posts) void supabase.upsertPost(p);
    }
    recordAudit({
      category: 'content',
      action: 'docs_imported',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      summary: `Imported ${result.data!.count} documents (${mode})`,
      ip: getClientIp(req),
    });
    res.json(result.data);
  });

  app.post('/api/admin/reset', ...adminOnly, (req: AuthenticatedRequest, res) => {
    const resetState = docsStore.resetDefaults();
    searchIndex.invalidate();
    recordAudit({
      category: 'content',
      action: 'docs_reset',
      actorId: req.auth!.userId,
      actorName: req.auth!.userName,
      summary: 'Reset documentation catalog to defaults',
      ip: getClientIp(req),
    });
    res.json({
      posts: resetState.posts,
      categories: resetState.categories,
      config: resetState.config,
      feedback: resetState.feedback,
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err: Error & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.status === 400) {
      res.status(400).json({ error: 'Malformed request body.' });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'disable-hmr-websocket-in-middleware-mode',
          transform(code, id) {
            if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middleware mode */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                )
                .replace(
                  'else throw new SendBeforeConnectError("invoke was called before connect");',
                  'else return;'
                )
                .replace(
                  'wsTransport.send(data);',
                  '/* HMR WebSocket disabled in middleware mode */'
                );
            }
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina server running on http://localhost:${PORT}`);
  });
}

void startServer();
