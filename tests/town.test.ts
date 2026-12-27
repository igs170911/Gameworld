import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { keepClear, roomToFall } from '../src/scene/collide';
import { roomBehind } from '../src/scene/follow';
import type { Spot } from '../src/scene/terrain';
import { arrive, within } from '../src/scene/terrain';
import { CENTRE, FLOOR, OUTLOOK, SOLIDS, STREET_GROUND } from '../src/scene/town/ground';
import { alongRoad, onRoad } from '../src/scene/town/road';

const { left, right, back, front } = STREET_GROUND.room;
const anywhere = fc.record({
  x: fc.double({ min: left, max: right, noNaN: true }),
  z: fc.double({ min: back, max: front, noNaN: true }),
});
const isInside = (spot: Spot): boolean =>
  SOLIDS.some((block) => {
    const [along, across] = within(block, spot);
    return Math.abs(along) < block.halfX && Math.abs(across) < block.halfZ;
  });

beforeAll(() => {
  arrive(STREET_GROUND);
});

describe('門外的街道', () => {
  it('走出門的地方是空的，不會卡在牆裡', () => {
    expect(isInside(OUTLOOK)).toBe(false);
    const { x, z } = keepClear(OUTLOOK);
    expect(Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z)).toBeLessThan(0.01);
  });

  it('斜著的房子也擋得住：一步一步走，不會走進任何一棟', async () => {
    await fc.assert(
      fc.property(fc.double({ min: 0, max: Math.PI * 2, noNaN: true }), (angle) => {
        let at: Spot = OUTLOOK;
        for (let i = 0; i < 400; i++) {
          at = keepClear({ x: at.x + Math.sin(angle), z: at.z + Math.cos(angle) });
          expect(isInside(at)).toBe(false);
        }
      }),
      { numRuns: 40 },
    );
  });

  it('在牆邊被打倒，也不會倒進牆裡', async () => {
    await fc.assert(
      fc.property(anywhere, fc.double({ min: 0, max: 6, noNaN: true }), (spot, heading) => {
        fc.pre(!isInside(spot));
        expect(isInside(roomToFall(keepClear(spot), heading))).toBe(false);
      }),
    );
  });
});

describe('鏡頭', () => {
  it('背後有房子就停在牆外；比房子高就看得過去', () => {
    const [house] = SOLIDS;
    if (!house) throw new Error('街上沒有房子');
    const cos = Math.cos(house.turn);
    const sin = Math.sin(house.turn);
    const away = house.halfX + 10;
    const from = { x: house.x + cos * away, y: 0, z: house.z + sin * away };
    const toward = { x: -cos, y: 0, z: -sin };
    expect(roomBehind(from, toward, 40)).toBeCloseTo(9.4, 1);
    expect(roomBehind({ ...from, y: house.top + 1 }, toward, 40)).toBe(40);
    expect(roomBehind(from, { x: cos, y: 0, z: sin }, 5)).toBe(5);
  });

  it('不會鑽到地板下', () => {
    const from = { ...OUTLOOK, y: FLOOR + 3 };
    expect(roomBehind(from, { x: 0, y: -1, z: 0 }, 40)).toBeCloseTo(2.4);
  });
});

describe('路', () => {
  it('路中線上的點，離中線是零', () => {
    for (const spot of CENTRE.slice(1, -1)) expect(alongRoad(spot).aside).toBeCloseTo(0);
  });

  it('光影圖的位置不會超出去', async () => {
    await fc.assert(
      fc.property(anywhere, (spot) => {
        const { v } = onRoad(spot);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }),
    );
    expect(onRoad(OUTLOOK).u).toBeGreaterThan(0);
    expect(onRoad(OUTLOOK).u).toBeLessThan(1);
  });
});
