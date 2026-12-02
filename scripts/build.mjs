// Builds the page into dist/: fetches Live2D's Core and the built-in model first (scripts/fetch.mjs; whoever
// builds accepts Live2D's terms for them), bundles page/main.ts, and puts Core and the model next to it.
// --page-only: the page alone into dist-page/ (no Live2D files: the Live2D edition fetches them at first start).
import { cpSync, copyFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';

const pageOnly = process.argv.includes('--page-only');
const out = pageOnly ? 'dist-page' : 'dist';
if (!pageOnly) {
  const { fetchLive2d } = await import('./fetch.mjs');
  await fetchLive2d('vendor', (s) => console.log(`fetching ${s}`));
}
mkdirSync(out, { recursive: true });
await build({
  entryPoints: ['page/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: `${out}/main.js`,
  sourcemap: true,
  minify: true,
  logLevel: 'warning',
});
copyFileSync('page/index.html', `${out}/index.html`);
if (!pageOnly) {
  copyFileSync('vendor/live2dcubismcore.min.js', `${out}/live2dcubismcore.min.js`);
  cpSync('vendor/model', `${out}/model`, { recursive: true });
}
console.log(`built ${out}/`);
