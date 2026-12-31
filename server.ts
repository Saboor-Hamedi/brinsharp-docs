import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fetchPublicDocsForSeo } from './src/lib/firestorePublicRest';
import { parseRoute } from './src/lib/router';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectHtmlSeo,
  resolveRouteSeo,
} from './src/lib/seo';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getRequestOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
  const host = (req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (never set X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(getRequestOrigin(req)));
  });

  app.get('/sitemap.xml', async (req, res) => {
    const { posts } = await fetchPublicDocsForSeo();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildSitemapXml(getRequestOrigin(req), posts));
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
    const indexHtmlPath = path.join(distDir, 'index.html');
    const cachedHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf-8')
      : null;

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', async (req, res) => {
        if (!cachedHtml) {
          res.status(404).send('Not Found');
          return;
        }
        const queryIdx = req.originalUrl.indexOf('?');
        const search = queryIdx >= 0 ? req.originalUrl.slice(queryIdx) : '';
        const parsed = parseRoute(req.path, search, '');
        const { posts, categories, config } = await fetchPublicDocsForSeo();
        const activePost = parsed.docSlug
          ? posts.find((p) => p.slug === parsed.docSlug) ?? null
          : null;
        const seo = resolveRouteSeo({
          view: parsed.view,
          activePost,
          categories,
          config,
        });
        const rendered = injectHtmlSeo(cachedHtml, getRequestOrigin(req), seo);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        if (seo.robots.startsWith('noindex')) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.send(rendered);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Brinsharp server running on http://localhost:${PORT}`);
  });
}

void startServer();
