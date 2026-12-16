import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromeExtension } from './extension/build.mjs';

// Generate a versioned Service Worker from Vite's actual production assets.
function offlineAssets() {
  return {
    name: 'bassroom-offline-assets',
    apply: 'build',
    closeBundle() {
      const dir = resolve('dist');
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
        .map((entry) => resolve(entry.parentPath ?? entry.path, entry.name))
        .sort();
      const key = createHash('sha256');
      for (const file of files) key.update(readFileSync(file));
      const assets = [
        './',
        ...files.map((file) => './' + file.slice(dir.length + 1).replaceAll('\\', '/')),
      ];
      const worker =
        `const CACHE='bassroom-${key.digest('hex').slice(0, 12)}';\nconst ASSETS=${JSON.stringify(
          assets,
        )};\n` + readFileSync('src/infrastructure/pwa/worker.js', 'utf8');
      writeFileSync(resolve(dir, 'sw.js'), worker);
    },
  };
}
export default defineConfig(({ mode }) => {
  const extension = mode === 'extension';
  return {
    base: './',
    plugins: [react(), extension ? chromeExtension() : offlineAssets()],
    build: {
      target: 'es2022',
      outDir: extension ? 'dist-extension' : 'dist',
      copyPublicDir: !extension,
    },
  };
});
