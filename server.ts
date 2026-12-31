import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import compression from 'compression';
import { createServer } from 'node:http';
import { createApiRoutes, type ApiResponse } from './server/apiRoutes.ts';
import { registerListingPrice, resolveProductPrice } from './server/priceResolver.ts';
import { readFileSync } from 'node:fs';
import {
  buildRobotsTxt,
  buildSitemapXml,
  metaForRequest,
  renderIndexHtml,
  resolveSiteUrl,
} from './server/seo.ts';
import {
  attachOptionalFirebaseAuth,
  type AuthenticatedRequest,
} from './server/firebaseAuth.ts';

// Support both the README's .env.local convention and the standard .env file.
dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

app.disable('x-powered-by');
// Number of proxies in front of the server that append to X-Forwarded-For. Too high and clients can
// fake their IP to dodge the rate limiter; use 0 when the server is reachable directly.
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY_HOPS?.trim() || 1);
if (!Number.isInteger(TRUST_PROXY_HOPS) || TRUST_PROXY_HOPS < 0 || TRUST_PROXY_HOPS > 10) {
  throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 10.');
}
app.set('trust proxy', TRUST_PROXY_HOPS);
// gzip/deflate responses (JS, CSS, JSON); images are already compressed and skipped by default.
app.use(compression());
// Baseline response hardening. A full CSP belongs at the reverse proxy / hosting layer.
// Vite/Express often serve text/* without an explicit charset; combined with
// nosniff the browser falls back to ISO-8859-1 and mojibakes UTF-8 (e.g. Amharic).
// Inject charset=utf-8 into every text/* Content-Type so UTF-8 is preserved.
const isDevEnv = process.env.NODE_ENV !== 'production';
const appCspHeader = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevEnv ? " 'unsafe-eval'" : ''} https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.google.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://accounts.google.com wss://*.firebaseio.com${isDevEnv ? ' ws: wss:' : ''}`,
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://*.usercontent.goog",
].join('; ');

app.use((req, res, next) => {
  const originalSetHeader = res.setHeader.bind(res);
  res.setHeader = (name: string, value: any) => {
    if (typeof name === 'string' && name.toLowerCase() === 'content-type' && typeof value === 'string') {
      if (!/charset=/i.test(value) && /^text\//i.test(value.trim())) {
        value = value.trim() + '; charset=utf-8';
      }
    }
    return originalSetHeader(name, value);
  };
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader('Content-Security-Policy', appCspHeader);
  }
  next();
});

type RateBucket = { count: number; resetAt: number };

function createRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }

    // Prevent unbounded growth in long-running processes.
    if (buckets.size > 10_000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    next();
  };
}

const apiRateLimiter = createRateLimiter(60_000, 120);
app.use('/api', apiRateLimiter);

// Parsed after the headers and the rate limiter, so malformed or oversized bodies get both too.
app.use(express.json({ limit: '1mb' }));
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  next(err);
});

app.use('/api', attachOptionalFirebaseAuth);

const apiRoutes = createApiRoutes({
  resolveProductPrice,
  registerListingPrice,
  environment: process.env.NODE_ENV || 'development',
  uptimeSeconds: () => process.uptime(),
});

for (const route of apiRoutes) {
  app[route.method](route.path, (req: AuthenticatedRequest, res, next) => {
    const apiReq = { body: req.body, authUser: req.authUser };
    Promise.resolve(route.handler(apiReq, res as unknown as ApiResponse)).catch(next);
  });
}

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Unexpected errors in an API handler answer in JSON (the app shows `error`) instead of
// Express's default HTML page, and never send a stack trace to the browser.
app.use('/api', (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    // e.g. a body over the 1 MB limit (413)
    return res.status(status).json({ error: 'The request could not be processed.' });
  }
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

// Vite / Static files setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: { server },
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    // Absolute links in canonical tags, link previews and the sitemap use the public address.
    const siteUrl = resolveSiteUrl(process.env.APP_URL);
    const indexTemplate = readFileSync(path.join(distDir, 'index.html'), 'utf8');
    // One address per page: /index.html is the home page.
    app.get('/index.html', (req, res) => {
      const query = new URLSearchParams(req.query as Record<string, string>).toString();
      res.redirect(301, query ? `/?${query}` : '/');
    });
    app.get('/robots.txt', (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('text/plain').send(buildRobotsTxt(siteUrl));
    });
    app.get('/sitemap.xml', (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('application/xml').send(buildSitemapXml(siteUrl));
    });
    app.use('/assets', express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    }));
    app.use(express.static(distDir, {
      index: false,
      maxAge: '1h',
    }));
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      const meta = metaForRequest(req.path, req.query as Record<string, unknown>, siteUrl);
      res.type('html').send(renderIndexHtml(indexTemplate, meta, siteUrl));
    });
  }

  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const HOST = process.env.HOST || '0.0.0.0';
  server.listen(PORT, HOST, () => {
    console.log(`🚀 Ter-Ter Platform Server running on http://${HOST}:${PORT}`);
  });
}

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

void startServer();
