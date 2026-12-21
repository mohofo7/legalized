// Builds the unpacked extension into dist/ (load it via chrome://extensions > Load unpacked, or about:debugging in Firefox).
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({ entryPoints: ['src/popup.ts'], bundle: true, format: 'esm', target: 'chrome120', outfile: 'dist/popup.js', minify: true });
// Injected into pages with chrome.scripting: a classic script, not a module.
await build({ entryPoints: ['src/overlay.ts'], bundle: true, format: 'iife', target: 'chrome120', outfile: 'dist/overlay.js', minify: true });
await cp('static', 'dist', { recursive: true });
await cp(require.resolve('axe-core/axe.min.js'), 'dist/axe.min.js');
await cp('../web/src/theme/fonts/archivo-latin.woff2', 'dist/archivo.woff2');
await cp('../web/src/theme/fonts/OFL-archivo.txt', 'dist/archivo-OFL.txt');
await cp('../../LICENSE', 'dist/LICENSE');
console.log('built dist/');
