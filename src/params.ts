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
  /**
   * Which of the model's parameters each part of the pose moves: its id, and `scale` (-1: the other way round).
   * Left out: Live2D's standard parameter ids (`STANDARD`), which most models use.
   */
  params?: Partial<Record<PoseChannel, ParamRef>>;
}

/** A model parameter: its id, or { id, scale }. */
export type ParamRef = string | { id: string; scale?: number };

/** The parts of the pose that move one parameter each. */
export type PoseChannel = 'headYaw' | 'headPitch' | 'headRoll' | 'bodyYaw' | 'bodyPitch' | 'bodyRoll' | 'eyeLOpen' | 'eyeROpen' | 'gazeX' | 'gazeY' | 'mouth' | 'breath';

/**
 * Live2D's standard parameter ids (Cubism Editor's own, used by most models). AngleX: to her left is positive (on
 * screen right); AngleY: up is positive (the pose's pitch is down, so -1); AngleZ and BodyAngleZ: to her left
 * (clockwise on screen) is positive, as the whole avatar's roll (measured off screen 2026-11-30).
 */
export const STANDARD: Record<PoseChannel, { id: string; scale: number }> = {
  headYaw: { id: 'ParamAngleX', scale: 1 },
  headPitch: { id: 'ParamAngleY', scale: -1 },
  headRoll: { id: 'ParamAngleZ', scale: 1 },
  bodyYaw: { id: 'ParamBodyAngleX', scale: 1 },
  bodyPitch: { id: 'ParamBodyAngleY', scale: -1 },
  bodyRoll: { id: 'ParamBodyAngleZ', scale: 1 },
  eyeLOpen: { id: 'ParamEyeLOpen', scale: 1 },
  eyeROpen: { id: 'ParamEyeROpen', scale: 1 },
  gazeX: { id: 'ParamEyeBallX', scale: 1 },
  gazeY: { id: 'ParamEyeBallY', scale: 1 },
  mouth: { id: 'ParamMouthOpenY', scale: 1 },
  breath: { id: 'ParamBreath', scale: 1 },
};

/** A pose part's parameter, from the profile or the standard one. */
export const paramOf = (profile: ModelProfile, ch: PoseChannel): { id: string; scale: number } => {
  const r = profile.params?.[ch];
  if (r === undefined) return STANDARD[ch];
  return typeof r === 'string' ? { id: r, scale: 1 } : { id: r.id, scale: r.scale ?? 1 };
};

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
  // the turns, onto the profile's parameters (eased into the model's limit when the settings ask)
  const add: Record<string, number> = {};
  const turns: [PoseChannel, number][] = [
    ['headYaw', pose.head.yaw],
    ['headPitch', pose.head.pitch],
    ['headRoll', pose.head.roll],
    ['bodyYaw', pose.body.yaw],
    ['bodyPitch', pose.body.pitch],
    ['bodyRoll', pose.body.roll],
  ];
  for (const [ch, v] of turns) {
    const p = paramOf(profile, ch);
    add[p.id] = turn(p.scale * v, p.id);
  }
  const set: Live2dParams['set'] = {};
  const put = (ch: PoseChannel, v: number) => {
    const p = paramOf(profile, ch);
    set[p.id] = { value: p.scale * v, weight: 1 };
  };
  put('eyeLOpen', 1 - pose.eyesClosed);
  put('eyeROpen', 1 - pose.eyesClosed);
  put('gazeX', pose.gaze.x);
  put('gazeY', pose.gaze.y);
  put('mouth', pose.mouth);
  put('breath', pose.breath);
  const eyes = new Set([paramOf(profile, 'eyeLOpen').id, paramOf(profile, 'eyeROpen').id]);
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
      if (eyes.has(id) && set[id]) {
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
