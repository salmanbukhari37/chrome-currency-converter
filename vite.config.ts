import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function readJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Record<
    string,
    unknown
  >;
}

/** Emits static extension files; package.json is the single source of the version. */
function extensionAssets(): Plugin {
  return {
    name: 'extension-assets',
    generateBundle() {
      const manifest = {
        ...readJson('./manifest.json'),
        version: readJson('./package.json').version,
      };
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: JSON.stringify(manifest, null, 2),
      });
      for (const fileName of ['content.css', 'eldorado.css']) {
        this.emitFile({
          type: 'asset',
          fileName,
          source: readFileSync(new URL(`./src/styles/${fileName}`, import.meta.url), 'utf8'),
        });
      }
    },
  };
}

// Builds the popup and the (ES module) service worker. The content script is
// built separately because Chrome requires it to be a single classic script.
export default defineConfig({
  plugins: [react(), tailwindcss(), extensionAssets()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    modulePreload: false,
    rolldownOptions: {
      input: { popup: 'popup.html', background: 'src/background/index.ts' },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
