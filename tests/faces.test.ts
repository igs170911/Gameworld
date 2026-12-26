import { describe, expect, it } from 'vitest';
import { blinkAt, Faces, headAt, HEADS } from '../src/scene/faces';

const FRAME = 1 / 60;

function run(faces: Faces, seconds: number): void {
  for (let time = 0; time < seconds; time += FRAME) faces.update(time, FRAME);
}

describe('家人的表情', () => {
  it('每個人都會眨眼，但大部分時間睜著', () => {
    for (const index of [0, 1, 2]) {
      const samples = Array.from({ length: 6000 }, (_, i) => blinkAt(i / 100, index));
      expect(Math.max(...samples)).toBeGreaterThan(0.95);
      expect(samples.filter((n) => n > 0).length).toBeLessThan(samples.length * 0.1);
    }
  });

  it('被逗笑的人笑一下就停，別人不受影響', () => {
    const faces = new Faces();
    faces.cheer(2);
    run(faces, 1);
    expect(faces.smile[1]).toBeGreaterThan(0.9);
    expect(faces.smile[0]).toBe(0);
    run(faces, 4);
    expect(faces.smile[1]).toBeLessThan(0.01);
  });

  it('自己沒有臉可以笑', () => {
    const faces = new Faces();
    faces.cheer(0);
    run(faces, 1);
    expect(faces.smile).toEqual([0, 0, 0]);
  });

  it('點到誰的臉就是誰，點旁邊沒有人', () => {
    HEADS.forEach(({ lon, lat }, i) => {
      expect(headAt(lon, lat)).toBe(i + 1);
    });
    expect(headAt(0, -60)).toBeNull();
  });
});
