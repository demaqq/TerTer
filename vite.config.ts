import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ mode }) => {
  // `vite build --mode artifact` makes a self-contained preview: relative asset
  // paths, no server (the /api handlers run in the browser) and no Firebase.
  const isArtifact = mode === 'artifact';
  return {
    base: isArtifact ? './' : '/',
    plugins: [react(), tailwindcss()],
    define: isArtifact
      ? {
          'import.meta.env.VITE_STATIC_DEMO': JSON.stringify('true'),
          'process.env.AUDIT_SIGNING_SALT': 'undefined',
        }
      : undefined,
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
        '../demo/localApi': path.resolve(
          import.meta.dirname,
          isArtifact ? 'src/demo/localApi.ts' : 'src/demo/unavailableApi.ts',
        ),
        ...(isArtifact ? { 'node:crypto': path.resolve(import.meta.dirname, 'src/demo/cryptoShim.ts') } : {}),
      },
    },
    build: {
      outDir: isArtifact ? 'dist-artifact' : 'dist',
      // Firestore is lazy-loaded after first paint, so its ~500 kB chunk does not block startup.
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor';
            }
            if (id.includes('node_modules/@firebase/firestore') || id.includes('node_modules/firebase/firestore')) {
              return 'firebase-firestore';
            }
            if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
              return 'firebase-core';
            }
            // Chart libraries are left to automatic splitting: they are only used by
            // lazily loaded partner views, and forcing them into one named chunk made the
            // shop's entry bundle depend on it (it captured shared helpers like react-is).
            if (id.includes('node_modules/lucide-react')) {
              return 'icons';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
