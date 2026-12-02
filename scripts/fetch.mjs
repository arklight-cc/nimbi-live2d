// Fetches what is Live2D's, never committed: Cubism Core for Web (from Live2D's own address) and the built-in
// model (default: Momose Hiyori, Live2D's sample, from Live2D's CubismWebSamples on GitHub). Whoever runs this
// accepts Live2D's terms for them:
//   Cubism Core: Live2D Proprietary Software License Agreement
//   Hiyori: Live2D Free Material License Agreement
// The build fetches into vendor/; the Live2D edition's desktop (nimbi-desktop-live2d) at first start, after the
// user agreed. Already fetched files are kept (delete the folder to fetch again).
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const CORE_URL = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js';
export const SAMPLES = { repo: 'Live2D/CubismWebSamples', ref: 'develop', dir: 'Samples/Resources/Hiyori' };
/** Where Live2D's terms are, for asking before fetching. */
export const TERMS = {
  core: 'https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html',
  model: 'https://www.live2d.com/eula/live2d-free-material-license-agreement_en.html',
};

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'nimbi-live2d fetch' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function save(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

/**
 * Core as <dir>/live2dcubismcore.min.js and the model in <dir>/model/ (each only when missing; the model is
 * fetched into a folder of its own first, so a broken fetch leaves nothing half there).
 * onStep: what it is doing, for showing.
 */
export async function fetchLive2d(dir, onStep = () => {}) {
  const core = join(dir, 'live2dcubismcore.min.js');
  if (!existsSync(core)) {
    onStep('Cubism Core');
    save(core, await get(CORE_URL));
  }
  const model = join(dir, 'model');
  if (!existsSync(model)) {
    const tree = JSON.parse((await get(`https://api.github.com/repos/${SAMPLES.repo}/git/trees/${SAMPLES.ref}?recursive=1`)).toString());
    const files = tree.tree.filter((t) => t.type === 'blob' && t.path.startsWith(`${SAMPLES.dir}/`));
    if (!files.length) throw new Error(`nothing at ${SAMPLES.dir} in ${SAMPLES.repo}`);
    const part = `${model}.part`;
    rmSync(part, { recursive: true, force: true });
    let n = 0;
    for (const f of files) {
      onStep(`the model (${++n}/${files.length})`);
      save(join(part, f.path.slice(SAMPLES.dir.length + 1)), await get(`https://raw.githubusercontent.com/${SAMPLES.repo}/${SAMPLES.ref}/${f.path}`));
    }
    renameSync(part, model);
  }
}

/** Whether Core and the model are there. */
export const hasLive2d = (dir) => existsSync(join(dir, 'live2dcubismcore.min.js')) && existsSync(join(dir, 'model'));
