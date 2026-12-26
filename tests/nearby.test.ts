import { describe, expect, it } from 'vitest';
import { nearestPerson } from '../src/scene/nearby';

const people = [
  { name: '阿嬤', neck: { x: 0, z: -7 } },
  { name: '表妹', neck: { x: -5.5, z: -4.4 } },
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
