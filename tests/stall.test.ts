import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { offersFor } from '../src/app/offers';
import { VENDOR } from '../src/app/strangers';
import { Lean } from '../src/scene/lean';
import type { Spot } from '../src/scene/terrain';
import { within } from '../src/scene/terrain';
import { thingOf } from '../src/scene/things';
import { alongRoad } from '../src/scene/town/road';
import {
  aroundStall,
  atStall,
  STALL,
  stallBlock,
  stallPlace,
  vendorPost,
} from '../src/scene/town/stall';
import { FACES, TUMBLE, tumble } from '../src/scene/town/tumble';
import type { Dice } from '../src/street/dice';
import { compare, nameOfPoints, pointsOf, rollDice } from '../src/street/dice';

const die = fc.integer({ min: 1, max: 6 });
const dice = fc.tuple(die, die, die, die);

describe('十八啦', () => {
  it.each<[Dice, string]>([
    [[6, 6, 3, 3], '十八啦'],
    [[2, 6, 2, 6], '十八啦'],
    [[1, 2, 5, 5], '逼機'],
    [[4, 1, 6, 4], '七點'],
    [[2, 2, 5, 5], '十點'],
    [[3, 3, 3, 3], '一色'],
    [[2, 2, 2, 5], '沒點'],
    [[1, 2, 3, 4], '沒點'],
  ])('%j 是 %s', (thrown, name) => {
    expect(nameOfPoints(pointsOf(thrown))).toBe(name);
  });

  it('怎麼排都一樣；有點就在三到十二之間，或是一色', async () => {
    await fc.assert(
      fc.property(dice, ([a, b, c, d]) => {
        const points = pointsOf([a, b, c, d]);
        expect(pointsOf([d, b, a, c])).toBe(points);
        if (points === null || a + b + c + d === a * 4) return;
        expect(points).toBeGreaterThanOrEqual(3);
        expect(points).toBeLessThanOrEqual(12);
      }),
    );
  });

  it('點數大的贏，一樣就重來', () => {
    expect(compare(12, 3)).toBe('win');
    expect(compare(3, 12)).toBe('lose');
    expect(compare(7, 7)).toBe('tie');
    expect(compare(pointsOf([1, 1, 1, 1]) ?? 0, 12)).toBe('win');
  });

  it('每顆都是一到六', () => {
    expect(rollDice(() => 0)).toEqual([1, 1, 1, 1]);
    expect(rollDice(() => 0.999)).toEqual([6, 6, 6, 6]);
  });
});

describe('碗裡的骰子', () => {
  it('停下來一定是擲出來的點數朝上，而且都在碗裡、沒有疊在一起', async () => {
    await fc.assert(
      fc.property(dice, (thrown) => {
        const rests = tumble(thrown, TUMBLE + 1);
        rests.forEach(({ position, turn }, i) => {
          const face = FACES[(thrown[i] ?? 1) - 1] ?? new THREE.Vector3();
          expect(face.clone().applyQuaternion(turn).y).toBeCloseTo(1);
          expect(Math.hypot(position.x, position.z)).toBeLessThan(0.5);
          for (const other of rests.slice(i + 1))
            expect(other.position.distanceTo(position)).toBeGreaterThan(0.4);
        });
      }),
    );
  });

  it('滾的時候不會飛出碗外，也不會掉到碗底下', () => {
    for (let time = 0; time < TUMBLE; time += 0.05)
      for (const { position } of tumble([1, 2, 3, 4], time)) {
        expect(Math.hypot(position.x, position.z)).toBeLessThan(1.1);
        expect(position.y).toBeGreaterThan(0.1);
      }
  });
});

describe('香腸攤', () => {
  const inside = (spot: Spot): boolean => {
    const [along, across] = within(stallBlock(), spot);
    return Math.abs(along) < stallBlock().halfX && Math.abs(across) < stallBlock().halfZ;
  };

  it('擺在空地上，不擋到馬路；老闆在後面，客人在前面', () => {
    const [shop, vendor, guest] = [stallBlock(), vendorPost(), stallPlace()].map(alongRoad);
    expect(shop?.aside).toBeGreaterThan(6);
    expect(vendor?.aside).toBeGreaterThan(shop?.aside ?? 0);
    expect(guest?.aside).toBeLessThan(shop?.aside ?? 0);
    expect(guest?.aside).toBeGreaterThan(3.5);
    expect(inside(vendorPost())).toBe(false);
  });

  it('站在前面才買得到', () => {
    expect(atStall(stallPlace())).toBe(true);
    expect(atStall({ x: 0, z: 0 })).toBe(false);
    expect(thingOf(STALL)).toBe('stall');
  });

  it('老闆追出來、走回去，都會繞過攤子', async () => {
    const angle = fc.double({ min: 0, max: Math.PI * 2, noNaN: true });
    await fc.assert(
      fc.property(angle, fc.double({ min: 25, max: 90, noNaN: true }), (turn, far) => {
        const post = vendorPost();
        const guest = { x: post.x + Math.sin(turn) * far, z: post.z + Math.cos(turn) * far };
        fc.pre(!inside(guest));
        for (const [from, goal] of [
          [post, guest],
          [guest, post],
        ] as const) {
          let at: Spot = from;
          for (let i = 0; i < 300 && Math.hypot(goal.x - at.x, goal.z - at.z) > 3; i++) {
            const next = aroundStall(at, goal);
            const left = Math.hypot(next.x - at.x, next.z - at.z);
            const step = Math.min(1, left) / Math.max(left, 0.01);
            at = { x: at.x + (next.x - at.x) * step, z: at.z + (next.z - at.z) * step };
            expect(inside(at)).toBe(false);
          }
          expect(Math.hypot(goal.x - at.x, goal.z - at.z)).toBeLessThan(9);
        }
      }),
    );
  });

  it('老闆有話可以聊', () => {
    expect(offersFor(VENDOR).length).toBeGreaterThan(3);
  });
});

describe('湊近看', () => {
  it('慢慢靠過去，看完就回到原本的鏡頭', () => {
    const [lean, camera] = [new Lean(), new THREE.PerspectiveCamera()];
    const view = { eye: new THREE.Vector3(0, 5, 0), look: new THREE.Vector3(0, 0, -1) };
    const frames = (count: number): number => {
      for (let i = 0; i < count; i++) {
        camera.position.set(10, 0, 0);
        camera.quaternion.identity();
        lean.apply(camera, 0.05);
      }
      return camera.position.distanceTo(view.eye);
    };
    expect(frames(1)).toBeGreaterThan(10);
    lean.view = view;
    expect(frames(60)).toBeLessThan(0.1);
    lean.view = null;
    frames(80);
    expect(camera.position.x).toBeCloseTo(10);
  });
});
