import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { along, POND as WATER, throwTo, trace, within } from '../src/scene/ballistics';
import { Closeup } from '../src/scene/closeup';
import { nookNear, peekFrom } from '../src/scene/cover';
import { Performer } from '../src/scene/people/performer';
import { Sidle } from '../src/scene/sidle';
import { Stride } from '../src/scene/stride';
import type { Block, Terrain } from '../src/scene/terrain';
import { arrive } from '../src/scene/terrain';
import { FLOOR, POND, STREET_GROUND } from '../src/scene/town/ground';
import { Walker } from '../src/scene/walker';

const G = 70;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const nothing = (): null => null;

/** 空地上只有這幾個方塊 */
function yard(...blocks: Block[]): Terrain {
  const room = { ...STREET_GROUND.room, left: -500, right: 500, back: -500, front: 500 };
  return { ...STREET_GROUND, room, blocks, rounds: [], shelves: [] };
}
const WALL: Block = { x: 0, z: 0, halfX: 20, halfZ: 2, turn: 0, top: FLOOR + 30 };
const CAR: Block = { ...WALL, top: FLOOR + 9 };

beforeEach(() => {
  arrive(STREET_GROUND);
});

describe('拋物線', () => {
  it('算出來的方向丟出去，剛好經過目標', () => {
    const [from, to] = [v(0, 8, 0), v(30, 2, -25)];
    const speed = throwTo(from, to, 88, G);
    expect(speed.length()).toBeCloseTo(88);
    const time = 30 / speed.x;
    expect(along({ from, speed, gravity: G }, time).distanceTo(to)).toBeLessThan(0.01);
  });

  it('太遠丟不到，就往那個方向丟最遠；不會往天上丟', () => {
    const from = v(0, 0, 0);
    const speed = throwTo(from, v(900, 0, 0), 50, G);
    expect(speed.y).toBeCloseTo(speed.x);
    expect(within(from, v(900, 0, 0), 50, G).x).toBeCloseTo((0.75 * 2500) / G);
    expect(within(from, v(9, 0, 0), 50, G).x).toBe(9);
  });

  it('途中先碰到什麼就停在那裡', () => {
    const flight = { from: v(0, 0, 0), speed: v(50, 0, 0), gravity: 0 };
    const wall = trace(flight, (a, b) => {
      return a.x < 20 && b.x >= 20 ? { part: 'wall', point: v(20, 0, 0) } : null;
    });
    expect(wall?.part).toBe('wall');
    expect(wall?.after).toBeCloseTo(0.4);
    expect(trace(flight, nothing)).toBeNull();
  });

  it('掉進埤塘算打到水面，不是塘底的地板', () => {
    const from = v(POND.x, FLOOR + 20, POND.z);
    const drop = { from, speed: v(0, 0, 0), gravity: G };
    const hit = trace(drop, (_, { x, z }) => ({ part: 'floor', point: v(x, FLOOR, z) }));
    expect(hit?.part).toBe('floor');
    const sunk = trace({ ...drop, from: v(POND.x, FLOOR - 7, POND.z) }, nothing);
    expect(sunk?.part).toBe(WATER);
    expect(sunk?.point.y).toBeCloseTo(FLOOR + POND.water);
  });
});

describe('掩護', () => {
  it('車子矮要蹲，牆高可以站；太遠、太矮就不能躲', () => {
    arrive(yard(CAR));
    expect(nookNear({ x: 5, z: 8 })).toMatchObject({ low: true, out: { z: 1 } });
    expect(nookNear({ x: 5, z: 30 })).toBeNull();
    arrive(yard(WALL));
    const nook = nookNear({ x: 5, z: -8 });
    expect(nook?.low).toBe(false);
    expect(nook?.spot.z).toBeCloseTo(-3.75);
    expect(nook?.spot.x).toBeCloseTo(5);
    arrive(yard({ ...WALL, top: FLOOR + 1 }));
    expect(nookNear({ x: 5, z: 8 })).toBeNull();
  });

  it('兩道牆選比較近的', () => {
    arrive(yard({ ...WALL, z: -8 }, { ...WALL, z: 12 }));
    expect(nookNear({ x: 0, z: 0 })?.out.z).toBeCloseTo(1);
  });

  it('牆角從旁邊探頭，中間站原地，矮的直接站起來', () => {
    arrive(yard(WALL));
    const corner = nookNear({ x: 17, z: 5 });
    if (!corner) throw new Error('應該躲得到');
    expect(peekFrom(corner, corner.spot, 0).x).toBeGreaterThan(20);
    const middle = { x: 0, z: 3.75 };
    expect(peekFrom(corner, middle, 0)).toBe(middle);
    expect(peekFrom({ ...corner, low: true }, corner.spot, 0)).toBe(corner.spot);
  });

  it('貼著牆左右走，走到牆角停；往外推就離開', () => {
    arrive(yard(WALL));
    const walker = new Walker();
    const nook = nookNear({ x: 0, z: 5 });
    if (!nook) throw new Error('應該躲得到');
    walker.place(nook.spot, 0);
    walker.sidle.rail = nook;
    for (let i = 0; i < 200; i++) walker.step(0, 0.8, 0, 0.05);
    expect(walker.at.x).toBeCloseTo(18.8, 0);
    expect(walker.at.z).toBeCloseTo(3.75, 1);
    for (let i = 0; i < 20; i++) walker.step(0.8, 0, 0, 0.05);
    expect(walker.sidle.rail).not.toBeNull();
    for (let i = 0; i < 40; i++) walker.step(-0.8, 0, 0, 0.05);
    expect(walker.sidle.rail).toBeNull();
    expect(walker.at.z).toBeGreaterThan(6);
  });
});

describe('舉著瞄準', () => {
  const FEET = { at: { x: 0, z: 0 }, crouched: false };
  const steps = (sidle: Sidle, heading: number | null): { x: number; z: number } => {
    let at = { x: 0, z: 0 };
    for (let i = 0; i < 40; i++)
      at = sidle.step(heading === null ? null : { heading, speed: 23 }, FEET, 0.05);
    return at;
  };

  it('往旁邊走，臉還是朝著瞄準的方向，用走的不會跑', () => {
    const stride = new Stride();
    const sidle = new Sidle(stride);
    expect(sidle.twist).toBe(0);
    sidle.facing = 0;
    expect(steps(sidle, Math.PI / 2).x).toBeCloseTo(0.6);
    expect(stride.heading + sidle.twist).toBeCloseTo(0);
    expect(sidle.back).toBe(false);
    expect(stride.gait).toBe('walk');
  });

  it('往後是倒退走；放手停下來', () => {
    const sidle = new Sidle(new Stride());
    sidle.facing = 0;
    expect(steps(sidle, Math.PI).z).toBeCloseTo(-0.6);
    expect(sidle.back).toBe(true);
    expect(steps(sidle, null).z).toBeCloseTo(0);
    expect(sidle.back).toBe(false);
  });

  it('腳照走、手一直舉著；翻滾和掉下去的時候先放下', () => {
    const performer = new Performer();
    performer.aim = 'sling';
    expect(performer.cue(0, 'walk')).toMatchObject({ clip: 'idle', hold: 'aimSling' });
    expect(performer.cue(12, 'walk')).toMatchObject({ clip: 'walk', hold: 'aimSling' });
    performer.perform('fireSling', 0.7);
    performer.update(0.1);
    expect(performer.since).toBeCloseTo(0.1);
    expect(performer.cue(0, 'walk')).toMatchObject({ clip: 'idle', upper: 'fireSling' });
    performer.perform('roll', 0.7);
    expect(performer.cue(0, 'walk').hold).toBeUndefined();
    performer.update(1);
    performer.airborne = true;
    expect(performer.cue(0, 'walk').clip).toBe('air');
  });

  it('鏡頭拉近、看窄一點，還可以換到左邊肩膀', () => {
    const closeup = new Closeup();
    expect(closeup.stand(15, 2.4)).toEqual({ distance: 15, shoulder: 2.4 });
    closeup.on = true;
    closeup.side = -1;
    for (let i = 0; i < 60; i++) closeup.update(0.05);
    expect(closeup.spread).toBeCloseTo(0.74);
    expect(closeup.lift).toBeGreaterThan(1);
    expect(closeup.stand(15, 2.4).shoulder).toBeCloseTo(-3.7);
  });
});
