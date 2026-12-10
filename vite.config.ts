import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base: the static build works on any host, sub-path or school intranet share.
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@content': fileURLToPath(new URL('./content', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // three.js core is one ~740 kB module that cannot be split further; it is lazy (3D chunk only).
    // Budgets are tracked gzipped in architecture §8; this limit only silences the raw-size warning.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // L6: split vendors so no chunk exceeds the 500 kB warning. 3D groups only load with the lazy Workspace.
        codeSplitting: {
          groups: [
            { name: 'vendor-three', priority: 10, test: /node_modules[\\/]three[\\/]/ },
            { name: 'vendor-r3f', priority: 10, test: /node_modules[\\/](@react-three|three-stdlib|camera-controls|maath|troika|@monogrid|meshline|stats-gl|suspend-react|its-fine)/ },
            { name: 'vendor-react', priority: 20, test: /node_modules[\\/](react|react-dom|scheduler|react-router|zustand|use-sync-external-store)[\\/]/ },
            { name: 'vendor-zod', priority: 20, test: /node_modules[\\/]zod[\\/]/ },
          ],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
