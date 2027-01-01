import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** What the game is made of, so that two browsers can tell whether they are playing the same one. */
const stamp = () => { const h = createHash('sha256'); for (const f of (readdirSync('src', { recursive: true }) as string[]).filter((q) => q.endsWith('.ts')).sort()) h.update(readFileSync(`src/${f}`)); return h.digest('hex').slice(0, 10); };

// A relative base keeps asset links valid on GitHub Pages whatever the repo is called.
// `--mode single` packs everything into one HTML file, for sharing as a single page.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __BUILD__: JSON.stringify(stamp()) },
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
