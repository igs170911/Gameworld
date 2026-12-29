import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { offersFor } from '../src/app/offers';
import { apartFrom } from '../src/scene/collide';
import { BULBS, LAMPS, LANTERNS, nearestLamp } from '../src/scene/town/lamps';
import { FLOOR } from '../src/scene/town/ground';
import { alongRoad, besideRoad } from '../src/scene/town/road';
import { atShrine, SHRINE, shrineTarget } from '../src/scene/town/shrine';
import { Vehicle } from '../src/scene/town/vehicle';
import { thingOf } from '../src/scene/things';

const build = (kind: 'scooter' | 'sedan'): Vehicle => {
  const vehicle = new Vehicle(`${kind}1`, kind, new THREE.Object3D());
  vehicle.park({ x: 100, z: 50, heading: 0 });
  return vehicle;
};

describe('下雨的傍晚', () => {
  it('路燈都在路旁邊，比人高', () => {
    for (const lamp of BULBS) {
      expect(Math.abs(alongRoad(lamp).aside)).toBeLessThan(9);
      expect(lamp.y - FLOOR).toBeGreaterThan(20);
    }
  });

  it('站在哪盞路燈底下，最近的就是那盞', () => {
    for (const lamp of LAMPS) expect(nearestLamp({ x: lamp.x + 1, z: lamp.z })).toEqual(lamp);
  });

  it('汽車前後各兩顆燈，機車各一顆，前燈在車頭', () => {
    const [car, scooter] = [build('sedan'), build('scooter')];
    expect(car.lamps(1)).toHaveLength(2);
    expect(scooter.lamps(-1)).toHaveLength(1);
    for (const { z } of car.lamps(1)) expect(z).toBeGreaterThan(50);
    for (const { z } of car.lamps(-1)) expect(z).toBeLessThan(50);
    const [left, right] = car.lamps(1).map(({ x }) => x - 100);
    expect(left).toBeCloseTo(-(right ?? 0));
  });

  it('沒人開就不亮燈，有人騎上去才亮', () => {
    const scooter = build('scooter');
    expect(scooter.running).toBe(false);
    scooter.occupy(true);
    expect(scooter.running).toBe(true);
    scooter.occupy(false);
    scooter.speed = 5;
    expect(scooter.running).toBe(true);
  });
});

describe('路邊的小土地公廟', () => {
  const inFront = besideRoad(72.25, -6.4);

  it('走到供桌前面就能拜，走遠了就不行', () => {
    expect(atShrine(inFront)).toBe(true);
    expect(atShrine(besideRoad(60, -6.4))).toBe(false);
    expect(thingOf(SHRINE)).toBe('altar');
  });

  it('從供桌前面看過去點得到廟', () => {
    const { x, z } = shrineTarget().position;
    const toward = new THREE.Vector3(x - inFront.x, 0, z - inFront.z).normalize();
    const ray = new THREE.Raycaster(new THREE.Vector3(inFront.x, FLOOR + 14, inFront.z), toward);
    expect(ray.intersectObject(shrineTarget()).length).toBeGreaterThan(0);
  });

  it('兩顆燈籠掛在廟的兩邊', () => {
    const [left, right] = LANTERNS.map((lantern) => alongRoad(lantern).ahead);
    expect(left).toBeLessThan(72.25);
    expect(right).toBeGreaterThan(72.25);
  });
});

describe('路上遇到的人', () => {
  it('路人也有話可以聊，每個話題都有回答；沒有這個人就沒有話題', () => {
    for (const seat of [4, 5, 6] as const) {
      const offers = offersFor(seat);
      expect(offers.length).toBeGreaterThan(0);
      for (const { replies } of offers) expect(replies.length).toBeGreaterThan(0);
    }
    expect(offersFor(99)).toEqual([]);
  });

  it('太近會被推開，方向不變；夠遠就不動', () => {
    const foe = { x: 10, z: 10 };
    const pushed = apartFrom(foe, { x: 10.5, z: 10 });
    expect(pushed.x).toBeGreaterThan(10.5);
    expect(pushed.z).toBeCloseTo(10);
    const far = { x: 40, z: 10 };
    expect(apartFrom(foe, far)).toBe(far);
    expect(apartFrom(foe, foe)).toBe(foe);
  });
});
