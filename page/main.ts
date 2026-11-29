/**
 * The page the Live2D edition's body shows in: index.html?body=<settings file>#token=<the window token>
 * The model is built in (model/, put there by the build); the settings' "model" must be "built-in".
 * The token is after # so it is never sent to the server or kept in its log.
 */
import { Body, firstPlacement, parseConfig, Stage, type ClientStatus, type StageHost } from '@arklight/nimbi-body';
import profile from '../profiles/hiyori.json';
import { createLive2dEngine } from '../src/engine.ts';

const note = document.getElementById('note')!;
const say = (s: string) => {
  note.textContent = s;
  note.hidden = !s;
};

async function main() {
  const settingsUrl = new URL(new URLSearchParams(location.search).get('body') ?? 'body.json', location.href);
  // the token after #, or (trying here, scripts/serve.mjs --token-from) from the page's own server
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || (await fetch('dev-token').then((r) => (r.ok ? r.text() : ''), () => ''));
  if (!token) return say('no token: open this page with #token=... after the address');
  const res = await fetch(settingsUrl);
  if (!res.ok) return say(`cannot read the settings (${settingsUrl.pathname}: ${res.status})`);
  const cfg = parseConfig(await res.json());
  if (cfg.engine !== 'live2d') return say(`these settings are for the ${cfg.engine} engine, not live2d`);
  const engine = createLive2dEngine(document.getElementById('body') as HTMLCanvasElement, { url: new URL(`model/${profile.model}`, location.href).href, profile }, cfg.frame);
  const status: Record<ClientStatus, string> = { connecting: 'connecting...', connected: '', refused: 'the window refused this token', closed: '' };
  const body = new Body(cfg, engine, { token, onStatus: (s, why) => say(s === 'refused' && why ? `refused: ${why}` : status[s]) });
  await body.start();
  // on the desktop's stage (a window over the whole screen): she stands where she stood, clicks go through but on her
  const host = (globalThis as unknown as { nimbiDesktop?: StageHost }).nimbiDesktop;
  if (host) new Stage(engine, host, (await host.placement()) ?? firstPlacement(innerWidth, innerHeight), window);
  // for trying by hand in the console: nimbiBody.signals.apply({ name: 'body.feeling', data: { feeling: 'happy' } })
  (globalThis as unknown as { nimbiBody: Body }).nimbiBody = body;
}

main().catch((e: unknown) => say(e instanceof Error ? e.message : String(e)));
