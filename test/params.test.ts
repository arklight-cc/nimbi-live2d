import type { Pose } from '@arklight/nimbi-body';
import { describe, expect, it } from 'vitest';
import profile from '../profiles/hiyori.json';
import { checkBuiltIn, live2dParams, onto, type ParamRange } from '../src/params.ts';

const pose = (p: Partial<Pose> = {}): Pose => ({
  mouth: 0,
  expressions: {},
  eyesClosed: 0,
  gaze: { x: 0, y: 0 },
  head: { yaw: 0, pitch: 0, roll: 0 },
  body: { yaw: 0, pitch: 0, roll: 0 },
  arms: { left: 0, right: 0 },
  shoulders: 0,
  whole: { x: 0, y: 0, roll: 0, pivot: 1 },
  breath: 0,
  state: 'awake',
  listening: false,
  speaking: false,
  thinking: false,
  visible: true,
  ...p,
});

describe('the model parameters each part of the pose moves', () => {
  it('are the profile\'s; Hiyori\'s written out are the standard ones, and another model can name its own', () => {
    const p = pose({ head: { yaw: 10, pitch: 5, roll: 3 }, body: { yaw: 1, pitch: 2, roll: 4 }, mouth: 0.7, eyesClosed: 0.2, expressions: { happy: 1 } });
    const bare = { ...profile, params: undefined };
    expect(live2dParams(p, profile)).toEqual(live2dParams(p, bare));
    const other = { ...profile, expressions: { happy: { EyeL: 0.6 } }, params: { headPitch: 'PARAM_ANGLE_Y', mouth: { id: 'MouthOpen', scale: 0.5 }, eyeLOpen: 'EyeL' } };
    const o = live2dParams(p, other);
    expect(o.add.PARAM_ANGLE_Y).toBe(5); // named plainly: no turning round
    expect(o.add.ParamAngleY).toBeUndefined();
    expect(o.set.MouthOpen).toEqual({ value: 0.35, weight: 1 });
    // an expression's eye opening scales that model's own eye parameter
    expect(o.set.EyeL!.value).toBeCloseTo(0.8 * 0.6, 9);
  });
});

describe('a pose as Live2D parameters', () => {
  it('arms and shoulders onto the model’s own ranges, from their defaults', () => {
    const ranges: Record<string, ParamRange> = { ParamArmLA: { min: -10, max: 10, def: 0 }, ParamArmRA: { min: -10, max: 10, def: 0 }, ParamShoulder: { min: -1, max: 1, def: 0 } };
    const p = live2dParams(pose({ arms: { left: 1, right: -0.5 }, shoulders: 0.5 }), profile, (id) => ranges[id] ?? null);
    expect(p.set.ParamArmLA).toEqual({ value: 10, weight: 1 });
    expect(p.set.ParamArmRA).toEqual({ value: -5, weight: 1 });
    expect(p.set.ParamShoulder).toEqual({ value: 0.5, weight: 1 });
    expect(onto(0, { min: 2, max: 8, def: 5 })).toBe(5);
    // no range known (a model without the parameter): left alone
    expect(live2dParams(pose({ arms: { left: 1, right: 1 } }), profile).set.ParamArmLA).toBeUndefined();
  });

  it('turns are added on the model\'s motion; down is AngleY negative', () => {
    const p = live2dParams(pose({ head: { yaw: 10, pitch: 5, roll: 3 }, body: { yaw: 1, pitch: 2, roll: 4 } }), profile);
    expect(p.add).toEqual({ ParamAngleX: 10, ParamAngleY: -5, ParamAngleZ: 3, ParamBodyAngleX: 1, ParamBodyAngleY: -2, ParamBodyAngleZ: 4 });
  });

  it('eyes, gaze, mouth and breath are set', () => {
    const p = live2dParams(pose({ eyesClosed: 1, gaze: { x: 0.5, y: -0.2 }, mouth: 0.7, breath: 0.3 }), profile);
    expect(p.set.ParamEyeLOpen).toEqual({ value: 0, weight: 1 });
    expect(p.set.ParamEyeBallX).toEqual({ value: 0.5, weight: 1 });
    expect(p.set.ParamMouthOpenY).toEqual({ value: 0.7, weight: 1 });
    expect(p.set.ParamBreath).toEqual({ value: 0.3, weight: 1 });
  });

  it('an expression is its parameter set by weight; during a change the mean of the two', () => {
    expect(live2dParams(pose({ expressions: { happy: 1 } }), profile).set.ParamMouthForm).toEqual({ value: 1, weight: 1 });
    expect(live2dParams(pose({ expressions: { happy: 0.5 } }), profile).set.ParamCheek).toEqual({ value: 0.6, weight: 0.5 });
    expect(live2dParams(pose({ expressions: { happy: 0.5, angry: 0.5 } }), profile).set.ParamMouthForm).toEqual({ value: 0, weight: 1 });
  });

  it('a surprised face opens the eyes wider, and blinks still close them', () => {
    expect(live2dParams(pose({ expressions: { surprised: 1 } }), profile).set.ParamEyeLOpen!.value).toBeCloseTo(1.3);
    expect(live2dParams(pose({ expressions: { surprised: 1 }, eyesClosed: 1 }), profile).set.ParamEyeLOpen!.value).toBe(0);
  });

  it('takes the built-in model only', () => {
    expect(() => checkBuiltIn('built-in', 'x/Hiyori.model3.json')).not.toThrow();
    expect(() => checkBuiltIn('someone-else.model3.json', 'x/Hiyori.model3.json')).toThrow(/built-in/);
  });
});
