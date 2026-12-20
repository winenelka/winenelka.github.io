import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Low-end Android on metered data is the common case in Tunisia, so the
// build splits vendor code out and targets browsers that actually ship there.
export default defineConfig({
  // GitHub Pages org site (winenelka.github.io) serves from the root.
  base: '/',
  plugins: [react()],
  build: {
    target: ['es2019', 'chrome70', 'safari12'],
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router')) return 'router';
          if (id.includes('@supabase')) return 'supabase';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('react')) return 'react';
          return 'vendor';
        },
      },
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
});
