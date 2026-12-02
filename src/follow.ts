/**
 * The pose from the core: nimbi-body works it out in the core and sends `body.pose` through the window about
 * 60 times a second; this follows it and gives the pose for each drawn frame, a moment behind and joined
 * smoothly between the two it falls between, so uneven arrival does not show. Nothing of nimbi-body's code runs
 * here (only its type), so this page with Live2D's Core holds no more than this repository's own code.
 */
import type { Pose } from '@arklight/nimbi-body';

export type FollowStatus = 'connecting' | 'connected' | 'refused' | 'closed';

/** Between a and b by k (0: a, 1: b): numbers along the way, anything else b's. */
export function between<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number' && typeof b === 'number') return (a + (b - a) * k) as T;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) {
    const out: Record<string, unknown> = {};
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    // a key only one has (an expression fading in or out): 0 on the other side
    for (const key of new Set([...Object.keys(ao), ...Object.keys(bo)])) {
      const x = ao[key] ?? (typeof bo[key] === 'number' ? 0 : bo[key]);
      const y = bo[key] ?? (typeof ao[key] === 'number' ? 0 : ao[key]);
      out[key] = between(x, y, k);
    }
    return out as T;
  }
  return b;
}

/**
 * Poses with when the core sent each (its clock, ms since 1970: the same PC's clock as ours), and the pose for a
 * moment, `delayMs` behind. By when they were sent, not when they came: two that come together (the page busy
 * drawing) would otherwise jump. The core sends one about every 16 ms, now and then 32 (Windows' timer), so
 * 40 ms behind always has the next one.
 */
export class PoseTrack {
  private readonly got: { t: number; pose: Pose }[] = [];
  constructor(readonly delayMs = 40) {}

  push(pose: Pose, t: number): void {
    this.got.push({ t, pose });
    while (this.got.length > 2 && this.got[1]!.t < t - 1000) this.got.shift();
  }

  /** The pose at `now - delayMs`; null before the first. */
  at(now: number): Pose | null {
    const g = this.got;
    if (!g.length) return null;
    const t = now - this.delayMs;
    if (t <= g[0]!.t) return g[0]!.pose;
    for (let i = g.length - 1; i > 0; i--) {
      const a = g[i - 1]!;
      const b = g[i]!;
      if (t >= a.t && t <= b.t) return between(a.pose, b.pose, b.t > a.t ? (t - a.t) / (b.t - a.t) : 1);
    }
    return g[g.length - 1]!.pose;
  }

  clear(): void {
    this.got.length = 0;
  }
}

/** The window connection for poses: hello with the token, follow body.pose, again after the core restarts. */
export class PoseFollower {
  readonly track = new PoseTrack();
  private ws: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private delay = 500;
  private stopped = false;

  constructor(private readonly o: { url: string; token: string; onStatus?: (s: FollowStatus, why?: string) => void }) {}

  start(): void {
    this.stopped = false;
    this.open();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.ws?.close();
    this.ws = null;
    this.o.onStatus?.('closed');
  }

  private open() {
    this.o.onStatus?.('connecting');
    const ws = new WebSocket(this.o.url);
    this.ws = ws;
    let refused = false;
    ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', version: 1, token: this.o.token }));
    ws.onmessage = (m) => {
      let msg: { type?: string; name?: string; at?: number; data?: unknown; message?: string };
      try {
        msg = JSON.parse(String(m.data)) as typeof msg;
      } catch {
        return;
      }
      if (msg.type === 'welcome') {
        this.delay = 500;
        ws.send(JSON.stringify({ type: 'subscribe', events: ['body.pose'] }));
        this.o.onStatus?.('connected');
      } else if (msg.type === 'event' && msg.name === 'body.pose' && msg.data && typeof msg.data === 'object') {
        this.track.push(msg.data as Pose, typeof msg.at === 'number' ? msg.at : Date.now());
      } else if (msg.type === 'error' && /token|version/.test(msg.message ?? '')) {
        refused = true;
        this.o.onStatus?.('refused', msg.message);
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.stopped || refused) return;
      this.timer = setTimeout(() => this.open(), this.delay);
      this.delay = Math.min(10_000, this.delay * 2);
    };
    ws.onerror = () => ws.close();
  }
}
