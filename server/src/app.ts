import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { validateAnalyzeRequest } from '../../shared/validation.js';
import { analyzeWithGeminiOrFallback } from './gemini.js';
import { createRateLimiter } from './rateLimit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Compiled output lives at server/dist/server/src/app.js; client dist is at client/dist
const DEFAULT_CLIENT_DIST_DIR = path.resolve(
  __dirname,
  '../../../../client/dist',
);

export interface CreateAppOptions {
  rateLimitWindowMs?: number;
  rateLimitMaxRequests?: number;
  clientDistDir?: string;
}

/**
 * Creates the configured Express application for /api routes and static frontend serving.
 */
export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const clientDistDir = options.clientDistDir ?? DEFAULT_CLIENT_DIST_DIR;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());

  app.use((_req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "connect-src 'self'",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=()');
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.json({ limit: '6mb' }));

  // Handle malformed or oversized JSON payloads cleanly
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      err.type === 'entity.parse.failed'
    ) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      err.type === 'entity.too.large'
    ) {
      res
        .status(413)
        .json({ error: 'Request payload is too large (max 6 MB).' });
      return;
    }
    next(err);
  });

  const analyzeRateLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? 60_000,
    maxRequests: options.rateLimitMaxRequests ?? 30,
  });

  app.get('/api/health', (_req, res) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    res.json({
      ok: true,
      geminiConfigured: Boolean(key && key !== 'your_gemini_api_key_here'),
    });
  });

  app.post('/api/analyze', analyzeRateLimiter, async (req, res) => {
    const validation = validateAnalyzeRequest(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const result = await analyzeWithGeminiOrFallback(validation.value);
    res.json(result);
  });

  if (fs.existsSync(clientDistDir)) {
    app.use(
      express.static(clientDistDir, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/')) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=31536000, immutable',
            );
          } else if (
            normalized.endsWith('/index.html') ||
            normalized.endsWith('/sw.js')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );

    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}
