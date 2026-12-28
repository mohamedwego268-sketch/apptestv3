import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': projectRoot,
      },
    },
    build: {
      // Modern browsers support modulepreload natively; the polyfill only
      // added bytes to the entry chunk. Dynamic imports still work without
      // it (they just lose preload hints on very old browsers).
      modulePreload: { polyfill: false },
      rollupOptions: {
        output: {
          // Stable vendor chunks improve browser caching without changing
          // startup/auth flow or the app's visual identity.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'vendor-react';
            if (id.includes('@supabase')) return 'vendor-supabase';
            if (id.includes('lucide-react')) return 'vendor-icons';
            // NOTE: do not manualChunk recharts/d3 here. Measured 2026-12-12:
            // it pulled the 477kB charts chunk into index.html modulepreload
            // (+466kB initial). Dynamic import in AdminPortal keeps it lazy.
            return undefined;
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
