// Builds the unpacked extension into dist/ (load it via chrome://extensions > Load unpacked, or about:debugging in Firefox).
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({ entryPoints: ['src/popup.ts', 'src/journey-page.ts'], bundle: true, format: 'esm', target: 'chrome120', outdir: 'dist', minify: true });
// Injected into pages with chrome.scripting, or run in the background: classic scripts, not modules.
await build({ entryPoints: ['src/overlay.ts', 'src/watcher.ts', 'src/background.ts'], bundle: true, format: 'iife', target: 'chrome120', outdir: 'dist', minify: true });
await cp('static', 'dist', { recursive: true });
await cp(require.resolve('axe-core/axe.min.js'), 'dist/axe.min.js');
await cp('../web/src/theme/fonts/archivo-latin.woff2', 'dist/archivo.woff2');
await cp('../web/src/theme/fonts/OFL-archivo.txt', 'dist/archivo-OFL.txt');
await cp('../../LICENSE', 'dist/LICENSE');
console.log('built dist/');
