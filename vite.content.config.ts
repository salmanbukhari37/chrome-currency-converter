import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome120',
    lib: {
      entry: 'src/content/index.ts',
      formats: ['iife'],
      name: 'SteamPkrConverter',
      fileName: () => 'content.js',
    },
  },
});
