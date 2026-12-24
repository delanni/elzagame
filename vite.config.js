import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    assetsInlineLimit: 0,
    emptyOutDir: true,
  },
  server: {
    port: 3006,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
