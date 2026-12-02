/**
 * The Live2D engine of the Live2D edition: Live2D's official Cubism Core (loaded by the page, never in this
 * repository) through pixi-live2d-display (MIT), showing one built-in model and no other. The pose moves her
 * every frame (src/params.ts); the model's own idle motions only when its profile names them.
 */
import type { Engine, Pose, SoftLimit } from '@arklight/nimbi-body';
import * as PIXI from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display/cubism4';
import { checkBuiltIn, live2dParams, type ModelProfile, type ParamRange } from './params.ts';

export interface BuiltInModel {
  /** Where the built-in model's .model3.json is served. */
  url: string;
  profile: ModelProfile;
}

/** frame: the body's settings' framing, over the profile's; softLimit: theirs too (see live2dParams). */
export function createLive2dEngine(canvas: HTMLCanvasElement, builtIn: BuiltInModel, frame?: { zoom?: number; top?: number }, softLimit?: SoftLimit): Engine & Required<Pick<Engine, 'hit'>> {
  // pixi-live2d-display finds PIXI's ticker on window
  (globalThis as unknown as { PIXI: typeof PIXI }).PIXI = PIXI;
  Live2DModel.registerTicker(PIXI.Ticker);
  const app = new PIXI.Application({ view: canvas, backgroundAlpha: 0, resizeTo: canvas.parentElement ?? window, antialias: true, autoDensity: true, resolution: globalThis.devicePixelRatio ?? 1 });
  let model: Live2DModel | null = null;
  // holds the model: the whole avatar moves and tilts with it, about the bottom middle of the window
  const holder = new PIXI.Container();
  app.stage.addChild(holder);
  let pose: Pose | null = null;
  /** Each drawable's bounds and opacity, for hit tests. */
  let drawables: { count: () => number; bounds: (i: number) => { x: number; y: number; width: number; height: number }; opacity: (i: number) => number } | null = null;

  const fit = () => {
    if (!model) return;
    const f = { ...builtIn.profile.frame, ...frame };
    const h = app.renderer.screen.height;
    const w = app.renderer.screen.width;
    const scale = (h / model.internalModel.originalHeight) * (f.zoom ?? 1);
    model.scale.set(scale);
    model.x = (w - model.internalModel.originalWidth * scale) / 2;
    model.y = h * (f.top ?? 0);
    place();
  };
  /** The whole avatar where the pose says. */
  const place = () => {
    const h = app.renderer.screen.height;
    const w = app.renderer.screen.width;
    const wh = pose?.whole ?? { x: 0, y: 0, roll: 0, pivot: 1 };
    holder.pivot.set(w / 2, h * wh.pivot);
    holder.position.set(w / 2 + wh.x * h, h * wh.pivot + wh.y * h);
    holder.rotation = (wh.roll * Math.PI) / 180;
  };

  return {
    async load(asked) {
      checkBuiltIn(asked, builtIn.url);
      const m = await Live2DModel.from(builtIn.url, { autoInteract: false });
      const internal = m.internalModel as unknown as {
        eyeBlink?: unknown;
        coreModel: {
          addParameterValueById(id: string, v: number): void;
          setParameterValueById(id: string, v: number, w?: number): void;
          getParameterIndex(id: string): number;
          getParameterMinimumValue(i: number): number;
          getParameterMaximumValue(i: number): number;
          getParameterDefaultValue(i: number): number;
        };
        on(e: string, f: () => void): void;
      };
      const ranges = new Map<string, ParamRange | null>();
      const range = (id: string) => {
        if (!ranges.has(id)) {
          const i = internal.coreModel.getParameterIndex(id);
          const c = internal.coreModel;
          ranges.set(id, i >= 0 ? { min: c.getParameterMinimumValue(i), max: c.getParameterMaximumValue(i), def: c.getParameterDefaultValue(i) } : null);
        }
        return ranges.get(id)!;
      };
      // blinking and breathing are ours
      internal.eyeBlink = undefined;
      const im = m.internalModel as unknown as { getDrawableIDs(): string[]; getDrawableBounds(i: number): { x: number; y: number; width: number; height: number }; coreModel: { getDrawableOpacity(i: number): number } };
      drawables = { count: () => im.getDrawableIDs().length, bounds: (i) => im.getDrawableBounds(i), opacity: (i) => im.coreModel.getDrawableOpacity(i) };
      internal.on('beforeModelUpdate', () => {
        if (!pose) return;
        const p = live2dParams(pose, builtIn.profile, range, softLimit);
        for (const [id, v] of Object.entries(p.add)) internal.coreModel.addParameterValueById(id, v);
        for (const [id, s] of Object.entries(p.set)) internal.coreModel.setParameterValueById(id, s.value, s.weight);
        m.visible = p.visible;
        place();
      });
      if (model) holder.removeChild(model);
      model = m;
      holder.addChild(m);
      fit();
      app.renderer.on('resize', fit);
      // the model's own idle loops only when the profile asks; otherwise none start by themselves
      const motions = m.internalModel.motionManager as unknown as { groups: { idle: string }; state: { shouldRequestIdleMotion(): boolean } };
      if (builtIn.profile.idle) motions.groups.idle = builtIn.profile.idle;
      else motions.state.shouldRequestIdleMotion = () => false;
    },
    expressions() {
      return Object.keys(builtIn.profile.expressions);
    },
    hit(x, y) {
      if (!model || !drawables || !model.visible) return false;
      // into the model's own space, then: on any drawable that shows
      const at = model.toModelPosition(new PIXI.Point(x, y));
      for (let i = 0, n = drawables.count(); i < n; i++) {
        if (drawables.opacity(i) < 0.1) continue;
        const b = drawables.bounds(i);
        if (at.x >= b.x && at.x <= b.x + b.width && at.y >= b.y && at.y <= b.y + b.height) return true;
      }
      return false;
    },
    update(p) {
      // drawn by pixi's own ticker; the pose is laid on at the model's next update
      pose = p;
    },
    dispose() {
      model?.destroy();
      model = null;
      app.destroy(false);
    },
  };
}
