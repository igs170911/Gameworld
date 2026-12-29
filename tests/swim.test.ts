import { beforeEach, describe, expect, it } from 'vitest';
import { knockback } from '../src/scene/knock';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { Performer } from '../src/scene/people/performer';
import { bedAt, depthAt, floatAt, inside, lookout } from '../src/scene/pond';
import { groundAt } from '../src/scene/props/ground';
import type { Spot } from '../src/scene/terrain';
import { arrive } from '../src/scene/terrain';
import { FLOOR, POND, STREET_GROUND } from '../src/scene/town/ground';
import { Walker } from '../src/scene/walker';

/** 塘的中心往路的方向 off 遠 */
const from = (off: number): Spot => ({ x: POND.x + off, z: POND.z });
const MIDDLE = from(0);
const SHORE = from(150);

function walk(walker: Walker, goal: Spot, seconds: number): void {
  walker.walkTo(goal);
  for (let t = 0; t < seconds; t += 0.05) walker.step(0, 0, 0, 0.05);
}

beforeEach(() => {
  arrive(STREET_GROUND);
});

describe('埤塘', () => {
  it('岸上是平的，斜下去到底，中間最深', () => {
    expect(inside(POND, SHORE)).toBeLessThan(0);
    expect(bedAt(SHORE)).toBe(0);
    expect(bedAt(from(115))).toBeLessThan(-5);
    expect(bedAt(MIDDLE)).toBe(-POND.deep);
    expect(depthAt(MIDDLE)).toBeCloseTo(POND.deep + POND.water);
    expect(floatAt(MIDDLE, 5)).toBeCloseTo(POND.water - 5);
    expect(floatAt(SHORE, 5)).toBe(0);
  });

  it('東西丟進去會沉到底；鏡頭不會跑到水裡', () => {
    expect(groundAt({ ...MIDDLE, y: 0 }, 0)).toBeCloseTo(FLOOR - POND.deep);
    expect(lookout(MIDDLE)).toBeGreaterThan(FLOOR + POND.water);
    expect(lookout(from(400))).toBe(-Infinity);
  });

  it('家裡沒有水', () => {
    arrive(LIVING_ROOM_GROUND);
    expect(depthAt({ x: 0, z: 13 })).toBe(0);
    expect(bedAt({ x: 0, z: 13 })).toBe(0);
    expect(lookout({ x: 0, z: 13 })).toBe(-Infinity);
  });
});

describe('游泳', () => {
  it('走下階梯，踩不到底就游，游得比走慢，回到岸邊又站起來', () => {
    const walker = new Walker();
    walker.place(SHORE, 0);
    walk(walker, MIDDLE, 12);
    expect(walker.swim.on).toBe(true);
    expect(walker.lift).toBeCloseTo(POND.water - 13.4, 0);
    expect(walker.speed).toBeLessThan(8);
    walk(walker, SHORE, 40);
    expect(walker.swim.on).toBe(false);
    expect(walker.lift).toBeCloseTo(0, 1);
  });

  it('潛下去，沒氣了自己浮上來；岸上不能潛', () => {
    const walker = new Walker();
    const { swim } = walker;
    swim.dive(true);
    expect(swim.under).toBe(false);
    walker.place(MIDDLE, 0);
    for (let i = 0; i < 30; i++) walker.step(0, 0, 0, 0.05);
    const float = walker.lift;
    swim.dive(true);
    for (let i = 0; i < 60; i++) walker.step(0, 0, 0, 0.05);
    expect(swim.under).toBe(true);
    expect(walker.lift).toBeLessThan(float - 5);
    expect(swim.slow(100)).toBe(15);
    for (let i = 0; i < 260; i++) walker.step(0, 0, 0, 0.05);
    expect(swim.under).toBe(false);
    expect(walker.lift).toBeCloseTo(float, 0);
  });

  it('動著就划水，停下來踩水，踩水時還能揮手', () => {
    const performer = new Performer();
    performer.swimming = 'swim';
    expect(performer.cue(9, 'walk')).toMatchObject({ clip: 'swim', rate: 1 });
    expect(performer.cue(0, 'walk').clip).toBe('tread');
    performer.perform('wave', 2);
    expect(performer.cue(0, 'walk')).toMatchObject({ clip: 'tread', upper: 'wave' });
    performer.swimming = 'dive';
    expect(performer.cue(9, 'walk').clip).toBe('dive');
    expect(performer.cue(0, 'walk').rate).toBeLessThan(0.5);
  });

  it('人被推下水也只是漂著', () => {
    const { goal } = knockback(from(110), -Math.PI / 2, 40);
    expect(floatAt(goal, 13.4)).toBeLessThan(POND.water);
  });
});
