import * as fc from 'fast-check';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { throttle } from '../src/app/driving';
import { greet, isStranger, lootOf, passerby } from '../src/app/strangers';
import { linesFor } from '../src/app/lines';
import { arrive, within } from '../src/scene/terrain';
import type { Garage } from '../src/scene/town/garage';
import { SOLIDS, STREET_GROUND } from '../src/scene/town/ground';
import { PARKED, RIDES } from '../src/scene/town/rides';
import { alongRoad, besideRoad } from '../src/scene/town/road';
import { Traffic } from '../src/scene/town/traffic';
import { Vehicle } from '../src/scene/town/vehicle';
import { constant } from './helpers';

const FRAME = 1 / 30;
const build = (kind: keyof typeof RIDES): Vehicle =>
  new Vehicle(`${kind}1`, kind, new THREE.Object3D());

/** 路中間的一台車，車頭順著路 */
function onStreet(kind: keyof typeof RIDES, ahead = 90): Vehicle {
  const car = build(kind);
  const { x, z, along } = besideRoad(ahead, 0);
  car.park({ x, z, heading: along });
  return car;
}

function drive(car: Vehicle, [ahead, aside]: readonly [number, number], seconds: number): void {
  for (let t = 0; t < seconds; t += FRAME) car.drive(ahead, aside, FRAME);
}

beforeEach(() => {
  arrive(STREET_GROUND);
});

describe('開車', () => {
  it('踩油門往前，放開慢慢停，煞車停得比較快', () => {
    const [coasting, braking] = [onStreet('sedan'), onStreet('sedan')];
    for (const car of [coasting, braking]) drive(car, [1, 0], 1.5);
    expect(coasting.speed).toBeGreaterThan(50);
    expect(alongRoad(coasting.at).ahead).toBeGreaterThan(92);
    drive(coasting, [0, 0], 0.5);
    drive(braking, [-1, 0], 0.5);
    expect(braking.speed).toBeLessThan(coasting.speed);
    drive(coasting, [0, 0], 20);
    expect(coasting.speed).toBe(0);
  });

  it('往右打車頭往右；車子停著就轉不動', () => {
    const car = onStreet('scooter');
    const { heading } = car;
    drive(car, [0, 1], 0.5);
    expect(car.heading).toBe(heading);
    drive(car, [1, 1], 0.6);
    expect(car.heading).toBeLessThan(heading);
  });

  it('怎麼亂開都不會開進房子裡', async () => {
    const input = fc.tuple(
      fc.double({ min: -1, max: 1, noNaN: true }),
      fc.double({ min: -1, max: 1, noNaN: true }),
    );
    await fc.assert(
      fc.property(fc.array(input, { minLength: 2, maxLength: 5 }), (moves) => {
        const car = onStreet('scooter', 10);
        for (const move of moves) {
          drive(car, move, 2);
          const inside = SOLIDS.some((block) => {
            const [along, across] = within(block, car.at);
            return Math.abs(along) < block.halfX && Math.abs(across) < block.halfZ;
          });
          expect(inside).toBe(false);
        }
      }),
      { numRuns: 30 },
    );
  });

  it('撞牆會停，也會通知撞得多大力', () => {
    // 正對著一間房子的側面開過去
    const house = SOLIDS.reduce((a, b) => (a.halfZ * a.halfX > b.halfZ * b.halfX ? a : b));
    const away = house.halfX + 90;
    const car = onStreet('pickup');
    car.park({
      x: house.x + Math.cos(house.turn) * away,
      z: house.z + Math.sin(house.turn) * away,
      heading: Math.atan2(-Math.cos(house.turn), -Math.sin(house.turn)),
    });
    const hits: number[] = [];
    car.onCrash = (speed) => hits.push(speed);
    drive(car, [1, 0], 4);
    expect(hits.length).toBeGreaterThan(0);
    expect(car.speed).toBeLessThan(30);
  });

  it('壓得到的範圍跟著車子轉', () => {
    const car = build('sedan');
    car.park({ x: 0, z: 0, heading: Math.PI / 2 });
    expect(car.covers({ x: 20, z: 0 })).toBe(true);
    expect(car.covers({ x: 0, z: 20 })).toBe(false);
    expect(car.covers({ x: 0, z: 20 }, 12)).toBe(true);
    expect([car.head, car.distance, car.seat]).toEqual([11, 62, null]);
    // 面向 +x，左邊是 -z
    expect(car.door.z).toBeLessThan(0);
  });

  it('踢汽車會叫幾秒，機車不會；有人騎就不擋路', () => {
    const [car, scooter] = [onStreet('sedan'), onStreet('scooter')];
    car.knock();
    scooter.knock();
    expect([car.alarmed, scooter.alarmed]).toEqual([true, false]);
    car.update(10);
    expect(car.alarmed).toBe(false);
    car.occupy(true);
    expect(car.block.x).toBeGreaterThan(1e5);
    car.occupy(false);
    expect(car.block.x).toBeCloseTo(car.at.x);
  });

  it('停車的位置都是空的，沒有卡在牆裡', () => {
    for (const { kind, ahead, aside } of PARKED) {
      const spot = besideRoad(ahead, aside);
      const [, wide] = RIDES[kind].half;
      const stuck = SOLIDS.some((block) => {
        const [along, across] = within(block, spot);
        return Math.abs(along) < block.halfX + wide && Math.abs(across) < block.halfZ + wide;
      });
      expect(stuck, `${kind} ${ahead}`).toBe(false);
    }
  });

  it('踏板比搖桿優先；搖桿稍微歪掉不算油門', () => {
    expect(throttle(1, -1)).toBe(1);
    expect(throttle(0, 0.2)).toBe(0);
    expect(throttle(0, 0.9)).toBe(1);
    expect(throttle(0, -0.9)).toBe(-1);
  });
});

describe('路上的車', () => {
  const open = (): { traffic: Traffic; cars: Vehicle[] } => {
    const cars: Vehicle[] = [];
    const garage = {
      build: (kind: keyof typeof RIDES) => {
        const car = build(kind);
        cars.push(car);
        return car;
      },
    };
    return { traffic: new Traffic(garage as unknown as Garage, constant(0)), cars };
  };
  const run = (traffic: Traffic, spot: { x: number; z: number }, seconds: number): void => {
    for (let t = 0; t < seconds; t += FRAME) traffic.update(FRAME, [spot]);
  };

  it('有人站在前面就停下來按喇叭，讓開就繼續走', () => {
    const { traffic, cars } = open();
    let honks = 0;
    traffic.onHonk = () => honks++;
    run(traffic, besideRoad(60, 2.4), 30);
    const [car] = cars;
    if (!car) throw new Error('路上沒有車');
    const stopped = alongRoad(car.at).ahead;
    expect(stopped).toBeLessThan(60);
    expect(stopped).toBeGreaterThan(35);
    expect(honks).toBeGreaterThan(1);
    run(traffic, besideRoad(60, 9), 4);
    expect(alongRoad(car.at).ahead).toBeGreaterThan(60);
  });

  it('從旁邊開過去會有聲音；被你開走就不會自己跑', () => {
    const { traffic, cars } = open();
    let passes = 0;
    traffic.onPass = () => passes++;
    run(traffic, besideRoad(60, 9), 25);
    expect(passes).toBeGreaterThan(0);
    const [car] = cars;
    if (!car) throw new Error('路上沒有車');
    traffic.release(car);
    const { x } = car.at;
    run(traffic, besideRoad(60, 9), 5);
    expect(car.at.x).toBe(x);
  });
});

describe('路人', () => {
  it('路中線旁邊的位置，換算過去再換回來一樣', async () => {
    const ahead = fc.double({ min: 0, max: 300, noNaN: true });
    const aside = fc.double({ min: -6, max: 6, noNaN: true });
    await fc.assert(
      fc.property(ahead, aside, (s, d) => {
        const back = alongRoad(besideRoad(s, d));
        expect(back.aside).toBeCloseTo(d, 0);
        expect(Math.abs(back.ahead - s)).toBeLessThan(1.5);
      }),
    );
  });

  it('座位號碼分得出家人和路人', () => {
    expect([1, 2, 3].some(isStranger)).toBe(false);
    for (const chance of [0, 0.5, 0.99]) expect(isStranger(passerby(constant(chance)))).toBe(true);
  });

  it('會打招呼、被打會叫、會生氣，別的話題就不講', () => {
    for (const seat of [4, 5, 6]) {
      expect(greet(seat, Math.random).text).not.toBe('');
      expect(linesFor(seat, 'hurt').length).toBeGreaterThan(0);
      expect(linesFor(seat, 'fight').length).toBeGreaterThan(0);
      expect(linesFor(seat, 'eat')).toEqual([]);
    }
    expect(lootOf(constant(0))).not.toBe('');
  });
});
