import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createApp } from './server/app.ts';

// AI Studio / Cloud Run route traffic to port 3000.
const PORT = 3000;
// `npm start` passes --production so the flag works on every OS (no NODE_ENV=... prefix needed).
const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--production');

async function startServer(): Promise<void> {
  const app = createApp({ production: isProduction });

  if (isProduction) {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    // Vite emits content-hashed filenames under /assets, so they can be cached forever.
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y' })
    );
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // Imported lazily so production never loads the Vite toolchain.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VayuMitra server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
