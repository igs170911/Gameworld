import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { keepClear, Walker } from '../src/scene/walker';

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
    walker.step(0, 1, 0, 0.1);
    expect(walker.at.x).toBeGreaterThan(x);
    walker.step(-1, 0, 0, 0.1);
    expect(walker.at.z).toBeGreaterThan(z);
  });

  it('點地板會走過去，走到就停', () => {
    const walker = new Walker();
    walker.stand();
    walker.walkTo({ x: 8, z: 14 });
    walk(walker, 0, 0, 0);
    expect(walker.at.x).toBeCloseTo(8, 1);
    expect(walker.at.z).toBeCloseTo(14, 1);
  });

  it('坐沙發比較矮，一走就站起來；坐回位子回到原點', () => {
    const walker = new Walker();
    walker.stand();
    const standing = walker.height;
    walker.restOnSofa();
    expect(walker.height).toBeLessThan(standing);
    walker.step(1, 0, 0, FRAME);
    expect(walker.height).toBe(standing);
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
});
