import { describe, expect, it } from 'vitest';
import { roomBehind } from '../src/scene/follow';
import { isBehind, nearestPerson } from '../src/scene/nearby';
import { LIVING_ROOM_GROUND } from '../src/scene/livingRoomGround';
import { arrive } from '../src/scene/terrain';

arrive(LIVING_ROOM_GROUND);

const people = [
  { name: '阿嬤', whereabouts: { x: 0, z: -7 } },
  { name: '表妹', whereabouts: { x: -5.5, z: -4.4 } },
];

describe('面前的人', () => {
  it('面對誰就是誰，背對就沒有人', () => {
    const at = { x: -10, z: -4.4 };
    expect(nearestPerson(people, { ...at, yaw: -Math.PI / 2 })).toBe('表妹');
    expect(nearestPerson(people, { ...at, yaw: Math.PI / 2 })).toBeNull();
    // 轉了好幾圈也算得對
    expect(nearestPerson(people, { ...at, yaw: -Math.PI / 2 + Math.PI * 6 })).toBe('表妹');
  });

  it('兩個都在面前就選近的，太遠就不算', () => {
    expect(nearestPerson(people, { x: -3, z: -1, yaw: 0 })).toBe('表妹');
    expect(nearestPerson(people, { x: -1, z: -1, yaw: 0 })).toBe('阿嬤');
    expect(nearestPerson(people, { x: 0, z: 14, yaw: 0 })).toBeNull();
  });
});

describe('從背後靠近', () => {
  const sitting = { facing: 0, whereabouts: { x: 0, z: -7 } };

  it('面向 +z 的人，-z 那邊才是背後', () => {
    expect(isBehind(sitting, { x: 0, z: -12 })).toBe(true);
    expect(isBehind(sitting, { x: 2, z: -11 })).toBe(true);
    expect(isBehind(sitting, { x: 0, z: 2 })).toBe(false);
    // 正側面還看得到
    expect(isBehind(sitting, { x: 5, z: -7 })).toBe(false);
  });
});

describe('鏡頭退到身後', () => {
  const head = { x: 0, y: 2, z: 0 };

  it('後面空就退到想要的距離，碰到牆就停在牆前', () => {
    expect(roomBehind(head, { x: 0, y: 0, z: 1 }, 15)).toBe(15);
    expect(roomBehind({ ...head, z: 15 }, { x: 0, y: 0, z: 1 }, 15)).toBeCloseTo(6.4);
    expect(roomBehind({ ...head, x: -10 }, { x: -1, y: 0, z: 0 }, 15)).toBeCloseTo(6.9);
    expect(roomBehind({ ...head, z: 30 }, { x: 0, y: 0, z: 1 }, 15)).toBe(0);
  });
});
