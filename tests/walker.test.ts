import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { glide, keepClear, roomToFall } from '../src/scene/collide';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { arrive } from '../src/scene/terrain';
import { Walker } from '../src/scene/walker';

arrive(LIVING_ROOM_GROUND);

const FRAME = 1 / 60;

function walk(walker: Walker, ahead: number, aside: number, yaw: number): void {
  for (let i = 0; i < 240; i++) walker.step(ahead, aside, yaw, FRAME);
}

describe('在客廳走動', () => {
  it('往哪個方向走都不會穿牆或踩進桌子', async () => {
    const angle = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
    await fc.assert(
      fc.property(fc.array(angle, { minLength: 1, maxLength: 6 }), (turns) => {
        const walker = new Walker();
        walker.stand();
        for (const yaw of turns) {
          walk(walker, 1, 0, yaw);
          const { x, z } = walker.at;
          expect(Math.abs(x)).toBeLessThanOrEqual(17.5);
          expect(z).toBeGreaterThanOrEqual(-17.5);
          expect(z).toBeLessThanOrEqual(22);
          expect(Math.hypot(x, z)).toBeGreaterThan(5.3);
        }
      }),
      { numRuns: 40 },
    );
  });

  it('往前是面向的方向，往右是右手邊', () => {
    const walker = new Walker();
    walker.stand();
    const { x, z } = walker.at;
    for (let i = 0; i < 30; i++) walker.step(0, 1, 0, FRAME);
    expect(walker.at.x).toBeGreaterThan(x + 1);
    for (let i = 0; i < 40; i++) walker.step(-1, 0, 0, FRAME);
    expect(walker.at.z).toBeGreaterThan(z + 1);
  });

  it('點地板會走過去，走到就停', () => {
    const walker = new Walker();
    walker.stand();
    walker.walkTo({ x: 8, z: 14 });
    walk(walker, 0, 0, 0);
    expect(walker.at.x).toBeCloseTo(8, 0);
    expect(walker.at.z).toBeCloseTo(14, 0);
    expect(walker.speed).toBe(0);
  });

  it('輕推用走的，推到底用跑的，蹲著走最慢；身體轉向走的方向', () => {
    const walker = new Walker();
    walker.stand();
    walker.at = { x: 8, z: 12 };
    const push = (ahead: number, frames: number): void => {
      for (let i = 0; i < frames; i++) walker.step(ahead, 0, Math.PI, FRAME);
    };
    push(0.5, 25);
    const walking = walker.speed;
    expect(walker.gait).toBe('walk');
    expect(Math.sin(walker.heading)).toBeCloseTo(0, 1);
    walker.at = { x: 8, z: 10 };
    push(1, 28);
    expect(walker.gait).toBe('run');
    expect(walker.speed).toBeGreaterThan(walking);
    walker.crouched = true;
    walker.at = { x: 8, z: 10 };
    push(1, 25);
    expect(walker.gait).toBe('sneak');
    expect(walker.speed).toBeLessThan(walking);
    walker.turnTo({ x: 100, z: walker.at.z });
    expect(walker.heading).toBeCloseTo(Math.PI / 2);
  });

  it('點牌桌另一邊會繞過去，不會卡在桌子前面', () => {
    const spots = [
      { x: 0, z: 13.5 },
      { x: 10, z: 12 },
      { x: -9, z: 13 },
      { x: 0, z: -13 },
      { x: 9.5, z: -12 },
      { x: -5, z: -13 },
      { x: 10, z: 2 },
      { x: -10.2, z: 5 },
    ];
    const far = spots.flatMap((from) => {
      return spots.map((goal) => {
        const walker = new Walker();
        walker.at = keepClear(from);
        walker.walkTo(goal);
        for (let i = 0; i < 900; i++) walker.step(0, 0, 0, FRAME);
        const { x, z } = keepClear(goal);
        return { from, goal, at: walker.at, left: Math.hypot(walker.at.x - x, walker.at.z - z) };
      });
    });
    expect(far.filter(({ left }) => left > 0.5)).toEqual([]);
  });

  it('坐沙發、蹲下比較矮；坐回位子回到原點', () => {
    const walker = new Walker();
    walker.stand();
    const standing = walker.head;
    walker.restOnSofa();
    expect(walker.head).toBeLessThan(standing);
    walker.pose('crouch');
    expect(walker.head).toBeLessThan(standing);
    walker.pose('stand');
    expect(walker.head).toBe(standing);
    expect(walker.arrived).toBe(true);
    walker.sit();
    expect(walker.at).toEqual({ x: 0, z: 9 });
  });

  it('站在障礙正中間也推得出來', () => {
    for (const spot of [
      { x: 0, z: 0 },
      { x: -14.5, z: -1.5 },
      { x: -11.5, z: -1 },
      { x: -13, z: 6.5 },
    ]) {
      const { x, z } = keepClear(spot);
      expect(Math.hypot(x - spot.x, z - spot.z)).toBeGreaterThan(0.5);
    }
  });

  it('往後倒不會撞牆：旁邊有空位就原地倒，背後是牆就往前挪', () => {
    expect(roomToFall({ x: 4, z: 9 }, Math.PI)).toEqual({ x: 4, z: 9 });
    const moved = roomToFall({ x: 4, z: 19 }, Math.PI);
    expect(moved.z).toBeLessThan(13);
    const half = glide({ x: 0, z: 0 }, { x: 10, z: 0 }, 0.2);
    expect(half.x).toBeGreaterThan(3);
    expect(half.x).toBeLessThan(10);
  });

  it('翻滾會往前衝一段', () => {
    const walker = new Walker();
    walker.stand();
    const { x, z } = walker.at;
    walker.turnTo({ x, z: 30 });
    walker.dash(0.3);
    for (let i = 0; i < 30; i++) walker.step(0, 0, 0, 1 / 30);
    expect(Math.hypot(walker.at.x - x, walker.at.z - z)).toBeGreaterThan(3);
  });
});
