/**
 * A pose (nimbi-body) as Live2D parameters, with the standard parameter names Cubism models use. Pure numbers,
 * so it is tested without Live2D. Turns are added (on top of the model's idle motion, when one plays); the eyes,
 * mouth and breath are set (they are ours).
 *
 * Expressions are the model profile's: each name is a set of parameter values (a model without .exp3 files
 * still gets faces), weighted by the pose.
 */
import { formula, type Pose, type SoftLimit } from '@arklight/nimbi-body';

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
  /**
   * The model's own parameters for the pose's arms (-1 to 1) and shoulders (0 to 1), each mapped onto that
   * parameter's own range from its default (so any model's arms work without numbers here).
   */
  parts?: { armLeft?: string[]; armRight?: string[]; shoulders?: string[] };
}

/** A parameter's range: its least, most and default value (from the model). */
export type ParamRange = { min: number; max: number; def: number };

export interface Live2dParams {
  /** Added to the model's own values (its motions). */
  add: Record<string, number>;
  /** Set, with a weight 0 to 1 (1: ours only). */
  set: Record<string, { value: number; weight: number }>;
  visible: boolean;
}

/** -1 to 1 onto a parameter's range: 0 its default, 1 its most, -1 its least. */
export const onto = (v: number, r: ParamRange) => r.def + (v >= 0 ? v * (r.max - r.def) : v * (r.def - r.min));

/**
 * Towards a turn's limit softly: as it is up to `knee` of the way, then easing into the limit (no flat stop where
 * the model would clamp it). Without a range, as it is.
 */
export const soft = (v: number, r: ParamRange | null, knee = 0.6): number => {
  if (!r) return v;
  const lim = v >= 0 ? r.max - r.def : r.def - r.min;
  const a = Math.abs(v);
  if (lim <= 0 || a <= knee * lim) return v;
  const k = knee * lim;
  return Math.sign(v) * (k + (lim - k) * Math.tanh((a - k) / (lim - k)));
};

/** softLimit: the body settings' way turns meet the model's limits (left out or "clamp": the model stops them flat). */
export function live2dParams(pose: Pose, profile: ModelProfile, range: (id: string) => ParamRange | null = () => null, softLimit?: SoftLimit): Live2dParams {
  const turn = (v: number, id: string) => {
    if (!softLimit || softLimit.curve === 'clamp') return v;
    if (softLimit.curve === 'tanh' && 'from' in softLimit) return soft(v, range(id), softLimit.from);
    // a formula of how far of the way to the limit
    const r = range(id);
    if (!r) return v;
    const lim = v >= 0 ? r.max - r.def : r.def - r.min;
    if (lim <= 0) return v;
    return Math.sign(v) * lim * formula(softLimit.curve)(Math.abs(v) / lim);
  };
  const add: Record<string, number> = {
    // AngleX: to her left is positive (on screen right); AngleY: up is positive; AngleZ and BodyAngleZ: to her
    // left (clockwise on screen) is positive, as the whole avatar's roll (measured off screen 2026-11-30: they were the
    // wrong way round, so the head and body tilted against the whole avatar)
    // (eased into the model's limit when the settings ask, not stopped flat at it)
    ParamAngleX: turn(pose.head.yaw, 'ParamAngleX'),
    ParamAngleY: turn(-pose.head.pitch, 'ParamAngleY'),
    ParamAngleZ: turn(pose.head.roll, 'ParamAngleZ'),
    ParamBodyAngleX: turn(pose.body.yaw, 'ParamBodyAngleX'),
    ParamBodyAngleY: turn(-pose.body.pitch, 'ParamBodyAngleY'),
    ParamBodyAngleZ: turn(pose.body.roll, 'ParamBodyAngleZ'),
  };
  const set: Live2dParams['set'] = {
    ParamEyeLOpen: { value: 1 - pose.eyesClosed, weight: 1 },
    ParamEyeROpen: { value: 1 - pose.eyesClosed, weight: 1 },
    ParamEyeBallX: { value: pose.gaze.x, weight: 1 },
    ParamEyeBallY: { value: pose.gaze.y, weight: 1 },
    ParamMouthOpenY: { value: pose.mouth, weight: 1 },
    ParamBreath: { value: pose.breath, weight: 1 },
  };
  // arms and shoulders, onto the model's own parameters
  const part = (ids: string[] | undefined, v: number) => {
    for (const id of ids ?? []) {
      const r = range(id);
      if (r) set[id] = { value: onto(v, r), weight: 1 };
    }
  };
  part(profile.parts?.armLeft, pose.arms.left);
  part(profile.parts?.armRight, pose.arms.right);
  part(profile.parts?.shoulders, pose.shoulders);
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
