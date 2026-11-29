// Fetches what is Live2D's, never committed: Cubism Core for Web (from Live2D's own address) into vendor/,
// and the built-in model into vendor/model/ (default: Momose Hiyori, Live2D's sample, from Live2D's
// CubismWebSamples on GitHub). Whoever runs this accepts Live2D's terms for them:
//   Cubism Core: Live2D Proprietary Software License Agreement
//   Hiyori: Live2D Free Material License Agreement
// Already fetched files are kept (delete vendor/ to fetch again).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const CORE = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js';
const SAMPLES = { repo: 'Live2D/CubismWebSamples', ref: 'develop', dir: 'Samples/Resources/Hiyori' };

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'nimbi-body-live2d fetch' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function save(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

const core = 'vendor/live2dcubismcore.min.js';
if (!existsSync(core)) {
  save(core, await get(CORE));
  console.log(`fetched ${core}`);
}

const model = 'vendor/model';
if (!existsSync(model)) {
  const tree = JSON.parse((await get(`https://api.github.com/repos/${SAMPLES.repo}/git/trees/${SAMPLES.ref}?recursive=1`)).toString());
  const files = tree.tree.filter((t) => t.type === 'blob' && t.path.startsWith(`${SAMPLES.dir}/`));
  if (!files.length) throw new Error(`nothing at ${SAMPLES.dir} in ${SAMPLES.repo}`);
  for (const f of files) save(join(model, f.path.slice(SAMPLES.dir.length + 1)), await get(`https://raw.githubusercontent.com/${SAMPLES.repo}/${SAMPLES.ref}/${f.path}`));
  console.log(`fetched the model: ${files.length} files into ${model}`);
}
