import express, { type Express } from 'express';
import { createApiRouter } from './apiRouter.ts';

const JSON_BODY_LIMIT = '64kb';

/**
 * Production Content-Security-Policy: same-origin scripts plus the Google
 * endpoints Firebase Auth/Firestore and Google Fonts need. No inline scripts.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://apis.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com",
  'frame-src https://*.firebaseapp.com https://accounts.google.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
const ONE_YEAR_SECONDS = 31_536_000;

/**
 * Creates the Express app with security headers, body limits, and the `/api`
 * router. Static/Vite serving is attached by `server.ts`, which keeps this
 * factory free of I/O so it can be exercised directly in tests.
 */
export function createApp(options: { production?: boolean } = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  // Cloud Run / AI Studio sit behind one proxy hop; trust it so `req.ip` is the
  // real client address and rate limits apply per user, not per load balancer.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Keeps window.opener isolation while still allowing the Google sign-in popup.
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (options.production) {
      res.setHeader('Strict-Transport-Security', `max-age=${ONE_YEAR_SECONDS}; includeSubDomains`);
      res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    }
    next();
  });

  app.use('/api', createApiRouter());

  // Malformed JSON or oversized bodies: answer with a clean 4xx instead of an HTML stack trace.
  app.use(
    (
      err: { status?: number; type?: string },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) return next(err);
      const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 500;
      res.status(status).json({
        error: status === 413 ? 'Request body is too large.' : 'Invalid request.',
      });
    }
  );

  return app;
}
