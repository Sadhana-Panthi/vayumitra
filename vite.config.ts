import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Images are referenced by root-relative URL (e.g. "/src/assets/images/hero.jpg")
 * rather than imported, so copy src/assets into dist/ to keep those URLs valid in production.
 */
function copyUnbundledSrcAssets(): Plugin {
  return {
    name: 'copy-unbundled-src-assets',
    apply: 'build',
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(import.meta.dirname, 'dist');
      const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
      if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
        fs.cpSync(srcAssets, path.join(distDir, 'src/assets'), { recursive: true, force: true });
      }
    },
  };
}

/** Long-lived vendor chunks: app deploys no longer invalidate cached Firebase/React. */
function vendorChunk(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined;
  if (id.includes('firebase')) return 'vendor-firebase';
  if (/[\/](react|react-dom|scheduler)[\/]/.test(id)) return 'vendor-react';
  return undefined;
}

// Set DISABLE_HMR=true to turn off hot reload and file watching (e.g. in hosted editors).
const hmrDisabled = process.env.DISABLE_HMR === 'true';

export default defineConfig({
  plugins: [react(), tailwindcss(), copyUnbundledSrcAssets()],
  build: {
    // The Firebase SDK is a single ~170 kB (gzip) vendor chunk that is cached across deploys.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: { manualChunks: vendorChunk },
    },
  },
  server: {
    hmr: !hmrDisabled,
    watch: hmrDisabled ? null : {},
  },
});
