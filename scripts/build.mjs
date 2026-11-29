// Builds the page into dist/: fetches Live2D's Core and the built-in model first (scripts/fetch.mjs; whoever
// builds accepts Live2D's terms for them), bundles page/main.ts, and puts Core and the model next to it.
import { cpSync, copyFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';

await import('./fetch.mjs');
mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['page/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/main.js',
  sourcemap: true,
  minify: true,
  logLevel: 'warning',
});
copyFileSync('page/index.html', 'dist/index.html');
copyFileSync('vendor/live2dcubismcore.min.js', 'dist/live2dcubismcore.min.js');
cpSync('vendor/model', 'dist/model', { recursive: true });
console.log('built dist/');
