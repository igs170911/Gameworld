import * as fc from 'fast-check';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { keepClear } from '../src/scene/collide';
import type { Pond } from '../src/scene/pond';
import { depthAt, pondAt, ringed } from '../src/scene/pond';
import { arrive } from '../src/scene/terrain';
import { BASIN, FLOOR, STREET_GROUND } from '../src/scene/town/ground';
import { alongRoad, besideRoad, onRoad, ROAD } from '../src/scene/town/road';
import { Bounds } from '../src/scene/town/wide/bounds';
import { Close } from '../src/scene/town/wide/close';
import type { Tree } from '../src/scene/town/wide/grove';
import type { Survey } from '../src/scene/town/wide/survey';
import { landAt, readSurvey, spotsOf } from '../src/scene/town/wide/survey';
import { sidewalk, Ways } from '../src/scene/town/wide/ways';
import { constant } from './helpers';

let survey: Survey;
let ponds: Pond[];
beforeAll(async () => {
  survey = await readSurvey();
  ponds = survey.ponds.map((shore) => ringed(spotsOf(shore), BASIN));
});
beforeEach(() => {
  arrive({ ...STREET_GROUND, ponds });
});

const HOME = { x: 2000, z: 0 };
const between = (min: number, max: number): fc.Arbitrary<number> =>
  fc.double({ min, max, noNaN: true });

describe('一公里的平面圖', () => {
  it('每一間都有自己的門牌，招牌有好幾種桌遊', () => {
    const numbers = survey.doors.map(({ number }) => number);
    expect(numbers.length).toBeGreaterThan(500);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(new Set(survey.doors.map(({ game }) => game)).size).toBeGreaterThan(8);
  });

  it('可以直接過去的地方都站得住，不在水裡、不在房子裡', () => {
    expect(survey.places.length).toBeGreaterThan(5);
    for (const place of survey.places) {
      expect(['water', 'flood', 'house', 'edge']).not.toContain(landAt(survey, place));
      expect(depthAt(place)).toBe(0);
    }
  });

  it('圖外面算邊界', () => {
    expect(landAt(survey, { x: 1e6, z: 0 })).toBe('edge');
  });

  it('怎麼走都走不出小鎮', async () => {
    const { edge } = STREET_GROUND;
    if (!edge) throw new Error('小鎮沒有邊界');
    await fc.assert(
      fc.property(between(-3e4, 3e4), between(-3e4, 3e4), (x, z) => {
        const spot = keepClear({ x, z });
        expect(Math.hypot(spot.x - edge.x, spot.z - edge.z)).toBeLessThan(edge.radius + 1);
      }),
    );
  });
});

describe('照位置分格', () => {
  it('找到的跟一個一個量的一樣', async () => {
    const spot = fc.record({ x: between(-3000, 3000), z: between(-3000, 3000) });
    await fc.assert(
      fc.property(fc.array(spot, { maxLength: 30 }), spot, between(0, 1500), (all, at, reach) => {
        const near = all.filter(({ x, z }) => Math.hypot(x - at.x, z - at.z) <= reach);
        expect(new Set(new Close(all).around(at, reach))).toEqual(new Set(near));
      }),
    );
  });
});

describe('照岸線的水塘', () => {
  const shore = [
    { x: 0, z: 0 },
    { x: 100, z: 0 },
    { x: 100, z: 200 },
    { x: 0, z: 200 },
  ];
  const pond = ringed(shore, { water: -6, deep: 20, run: 30 });

  it('裡面是正的、外面是負的，都是離岸邊多遠', () => {
    expect([pond.x, pond.z]).toEqual([50, 100]);
    expect(pond.within({ x: 30, z: 100 })).toBeCloseTo(30);
    expect(pond.within({ x: -20, z: 100 })).toBeCloseTo(-20);
    expect(pond.within({ x: 103, z: 204 })).toBeCloseTo(-5);
  });

  it('大埤塘中間很深，踩得到岸邊', () => {
    const big = ponds.find(({ reach }) => reach > 800);
    if (!big) throw new Error('沒有大埤塘');
    expect(pondAt(big)).toBe(big);
    expect(depthAt(big)).toBeGreaterThan(10);
  });
});

describe('旁邊會擋路的東西', () => {
  const trees = new Close<Tree>([
    { x: 2050, z: 20, kind: 0, size: 1, turn: 0 },
    { x: 2060, z: 20, kind: 2, size: 1, turn: 0 },
  ] as unknown as Tree[]);

  it('走過去才換成那邊的房子，每一間叫得出門牌', () => {
    const bounds = new Bounds(survey, trees);
    bounds.update(HOME);
    expect(bounds.rounds).toContainEqual({ x: 2050, z: 20, radius: 2.4 });
    expect(bounds.rounds.filter(({ x, z }) => x === 2060 && z === 20)).toEqual([]);
    const { walls } = bounds;
    bounds.update({ x: 2010, z: 0 });
    expect(bounds.walls).toBe(walls);
    const far = survey.places.find(({ name }) => name === '透天厝巷子');
    if (!far) throw new Error('少了透天厝巷子');
    bounds.update(far);
    expect(bounds.walls).not.toBe(walls);
    const boxes = bounds.stands();
    expect(boxes[0]?.name).toBe('floor');
    expect(boxes.filter(({ name }) => /^house\d+$/u.test(name)).length).toBeGreaterThan(10);
    expect(boxes[1]?.position.y).toBe(FLOOR);
    expect(bounds.stands()[1]).toBe(boxes[1]);
  });
});

describe('路人走的路', () => {
  it('走在路邊，不走中間', () => {
    const spots = [HOME, { x: 2000, z: -300 }];
    const [right, left] = [1, -1].map((side) => sidewalk({ half: 40, spots }, side as 1 | -1));
    expect(right?.map(({ x }) => x)).toEqual(Array(6).fill(2035));
    expect(left?.[0]?.x).toBe(1965);
  });

  it('出現在看不清楚的地方；附近沒有路就沒有人', () => {
    for (const luck of [0, 0.4, 0.9]) {
      const route = new Ways(survey.paths, constant(luck)).near(HOME);
      const [first] = route ?? [];
      if (!first) throw new Error('家附近應該有路');
      const away = Math.hypot(first.x - HOME.x, first.z - HOME.z);
      expect(away).toBeGreaterThan(800);
      expect(away).toBeLessThan(1500);
    }
    expect(new Ways(survey.paths, constant(0)).near({ x: 1e6, z: 0 })).toBeNull();
  });

  it('只剩路的盡頭在附近，就從盡頭走回來', () => {
    const route = new Ways([[30, 0, 0, 0, 900]], constant(0)).near({ x: 0, z: 0 });
    expect(route?.length).toBeGreaterThan(2);
    expect(route?.at(-1)?.z).toBe(0);
  });
});

describe('大馬路', () => {
  it('沿路算出來的位置，走回去是同一點', () => {
    for (let ahead = ROAD.from; ahead < ROAD.to; ahead += 37) {
      const back = alongRoad(besideRoad(ahead, 2));
      expect(Math.abs(back.ahead - ahead)).toBeLessThan(4);
      expect(back.aside).toBeCloseTo(2, 0);
    }
  });

  it('光影圖外面都算曬得到太陽', () => {
    expect(onRoad(besideRoad(ROAD.to, 0))).toEqual({ u: 0.999, v: 0.999 });
    expect(onRoad(besideRoad(50, 60)).u).toBe(0.999);
  });
});
