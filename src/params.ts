/**
 * A pose (nimbi-body) as Live2D parameters, with the standard parameter names Cubism models use. Pure numbers,
 * so it is tested without Live2D. Turns are added (on top of the model's idle motion, when one plays); the eyes,
 * mouth and breath are set (they are ours).
 *
 * Expressions are the model profile's: each name is a set of parameter values (a model without .exp3 files
 * still gets faces), weighted by the pose.
 */
import type { Pose } from '@arklight/nimbi-body';

/** What goes with the built-in model: its file, idle motion group, framing, and expressions as parameter sets. */
export interface ModelProfile {
  model: string;
  /**
   * The model's own idle motion group, played under the pose. Left out by default (2026-11-29, the owner: the
   * same few recorded loops going round look stranger than movement with reasons; only the pose moves her).
   */
  idle?: string;
  /** zoom: x the height that fits; top: where her head is, from the top (share of the height). */
  frame?: { zoom?: number; top?: number };
  expressions: Record<string, Record<string, number>>;
}

export interface Live2dParams {
  /** Added to the model's own values (its motions). */
  add: Record<string, number>;
  /** Set, with a weight 0 to 1 (1: ours only). */
  set: Record<string, { value: number; weight: number }>;
  visible: boolean;
}

export function live2dParams(pose: Pose, profile: ModelProfile): Live2dParams {
  const add: Record<string, number> = {
    // AngleX: to her left is positive on screen right; AngleY: up is positive; AngleZ: tilt
    ParamAngleX: pose.head.yaw,
    ParamAngleY: -pose.head.pitch,
    ParamAngleZ: -pose.head.roll,
    ParamBodyAngleX: pose.body.yaw,
    ParamBodyAngleY: -pose.body.pitch,
    ParamBodyAngleZ: -pose.body.roll,
  };
  const set: Live2dParams['set'] = {
    ParamEyeLOpen: { value: 1 - pose.eyesClosed, weight: 1 },
    ParamEyeROpen: { value: 1 - pose.eyesClosed, weight: 1 },
    ParamEyeBallX: { value: pose.gaze.x, weight: 1 },
    ParamEyeBallY: { value: pose.gaze.y, weight: 1 },
    ParamMouthOpenY: { value: pose.mouth, weight: 1 },
    ParamBreath: { value: pose.breath, weight: 1 },
  };
  // each expression the pose names, by its weight (two during a change: their weighted mean); an expression's
  // eye opening scales ours, so blinks go on
  const sums: Record<string, { vw: number; w: number }> = {};
  for (const [name, w] of Object.entries(pose.expressions)) {
    for (const [id, value] of Object.entries(profile.expressions[name] ?? {})) {
      if (id === 'ParamEyeLOpen' || id === 'ParamEyeROpen') {
        set[id] = { value: set[id]!.value * (1 + (value - 1) * w), weight: 1 };
        continue;
      }
      const s = (sums[id] ??= { vw: 0, w: 0 });
      s.vw += value * w;
      s.w += w;
    }
  }
  for (const [id, s] of Object.entries(sums)) if (s.w > 0) set[id] = { value: s.vw / s.w, weight: Math.min(1, s.w) };
  return { add, set, visible: pose.visible };
}

/** The built-in model only: an engine of Live2D's official SDK takes no other (docs/DESIGN.md §1). */
export function checkBuiltIn(asked: string, builtIn: string): void {
  if (asked !== 'built-in' && asked !== builtIn) throw new Error(`this body has one built-in model and takes no other (asked for "${asked}"); for other models use the Integrated edition`);
}
