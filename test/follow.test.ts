import type { Pose } from '@arklight/nimbi-body';
import { describe, expect, it } from 'vitest';
import { between, PoseTrack } from '../src/follow.ts';

const pose = (yaw: number, o: Partial<Pose> = {}) => ({ head: { yaw, pitch: 0, roll: 0 }, expressions: {}, speaking: false, ...o }) as unknown as Pose;

describe('following the core\'s poses', () => {
  it('joins two poses smoothly: numbers along the way, an expression only one has from or to 0, the rest the newer', () => {
    const m = between(pose(0, { expressions: { smile: 1 } }), pose(10, { expressions: { angry: 1 }, speaking: true }), 0.25);
    expect(m.head.yaw).toBe(2.5);
    expect(m.expressions).toEqual({ smile: 0.75, angry: 0.25 });
    expect(m.speaking).toBe(true);
  });
  it('gives the pose a moment behind, between the two it falls between, however unevenly they came', () => {
    const t = new PoseTrack(30);
    expect(t.at(0)).toBeNull();
    t.push(pose(0), 100);
    t.push(pose(10), 120);
    t.push(pose(20), 145); // late
    expect(t.at(100)!.head.yaw).toBe(0); // before the first: the first
    expect(t.at(140)!.head.yaw).toBeCloseTo(5, 9); // 110: halfway between the first two
    expect(t.at(162.5)!.head.yaw).toBeCloseTo(15, 9); // 132.5: halfway between 120 and 145
    expect(t.at(500)!.head.yaw).toBe(20); // past the last: the last
  });
});
