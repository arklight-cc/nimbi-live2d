/**
 * The page the Live2D edition's body shows in: index.html?body=<settings file>#token=<the window token>
 * The model is built in (model/, put there by the build); the settings' "model" must be "built-in".
 * The token is after # so it is never sent to the server or kept in its log.
 *
 * It only draws: how she should look comes from the core (nimbi-body's `body` module) as `body.pose`, through
 * the window. The settings file is read here only for the window's address, the engine and the framing.
 */
import profile from '../profiles/hiyori.json';
import { clickThrough, type ClickHost } from '../src/click.ts';
import { createLive2dEngine } from '../src/engine.ts';
import { PoseFollower, type FollowStatus } from '../src/follow.ts';

const note = document.getElementById('note')!;
const say = (s: string) => {
  note.textContent = s;
  note.hidden = !s;
};

type Settings = { engine?: string; model?: string; window?: { url?: string }; frame?: { zoom?: number; top?: number } };

async function main() {
  const settingsUrl = new URL(new URLSearchParams(location.search).get('body') ?? 'body.json', location.href);
  // the token after #, or (trying here, scripts/serve.mjs --token-from) from the page's own server
  const token = new URLSearchParams(location.hash.slice(1)).get('token') || (await fetch('dev-token').then((r) => (r.ok ? r.text() : ''), () => ''));
  if (!token) return say('no token: open this page with #token=... after the address');
  const res = await fetch(settingsUrl);
  if (!res.ok) return say(`cannot read the settings (${settingsUrl.pathname}: ${res.status})`);
  const cfg = (await res.json()) as Settings;
  if (cfg.engine !== 'live2d') return say(`these settings are for the ${cfg.engine} engine, not live2d`);
  const engine = createLive2dEngine(document.getElementById('body') as HTMLCanvasElement, { url: new URL(`model/${profile.model}`, location.href).href, profile }, cfg.frame);
  await engine.load(cfg.model ?? 'built-in');
  const status: Record<FollowStatus, string> = { connecting: 'connecting...', connected: '', refused: 'the window refused this token', closed: '' };
  let connected = false;
  const follower = new PoseFollower({
    url: cfg.window?.url ?? 'ws://127.0.0.1:7461',
    token,
    onStatus: (s, why) => {
      connected = s === 'connected';
      say(s === 'refused' && why ? `refused: ${why}` : status[s]);
    },
  });
  follower.start();
  let last = performance.now();
  // ?stats: each drawn frame's time and head turn kept for checking smoothness (nimbiStats in the console)
  const stats: number[][] | null = new URLSearchParams(location.search).has('stats') ? ((globalThis as unknown as { nimbiStats: number[][] }).nimbiStats = []) : null;
  const frame = (t: number) => {
    // by the clock the core stamps its poses with (this PC's)
    const pose = follower.track.at(performance.timeOrigin + t);
    // the core gone: no voice any more, so the mouth closes; she stays as she was until it is back
    if (pose) engine.update(connected ? pose : { ...pose, mouth: 0, speaking: false, listening: false, thinking: false }, t - last);
    if (stats && pose) stats.push([t, pose.head.yaw, pose.head.roll, pose.body.roll]);
    last = t;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // in the desktop's window: clicks go through everywhere but on her
  const host = (globalThis as unknown as { nimbiDesktop?: ClickHost }).nimbiDesktop;
  if (host) clickThrough((x, y) => engine.hit(x, y), host, window);
}

main().catch((e: unknown) => say(e instanceof Error ? e.message : String(e)));
