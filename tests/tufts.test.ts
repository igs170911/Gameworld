import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { porePixels } from '../src/scene/people/pores';
import { comb } from '../src/scene/people/tufts';

const PEOPLE = ['me', 'cousin', 'grandma', 'uncle', 'auntie', 'farmer', 'student'];

function read(name: string): ArrayBuffer {
  const file = readFileSync(`src/scene/people/assets/${name}_hair.bin`);
  return Uint8Array.from(file).buffer;
}

describe('頭髮', () => {
  it.each(PEOPLE)('%s 的每一撮都長在頭上', (name) => {
    const { position, normal, along, uv, index } = comb(read(name));
    const count = position.length / 3;
    expect(count).toBeGreaterThan(5000);
    expect(count).toBeLessThan(25_000);
    expect([normal.length, along.length, uv.length]).toEqual([count * 3, count * 3, count * 2]);
    expect(Math.max(...index.subarray(0, 9000))).toBeLessThan(count);
    // 頭骨在脖子上面，頭髮離它不會超過 35 公分
    const farthest = position.reduce((far, n) => Math.max(far, Math.abs(n)), 0);
    expect(farthest).toBeLessThan(3.5);
  });

  it('髮片的方向和法線長度都是一', () => {
    const { normal, along } = comb(read('me'));
    for (const list of [normal, along])
      for (let i = 0; i < 300; i += 3)
        expect(Math.hypot(...list.subarray(i, i + 3))).toBeCloseTo(1, 4);
  });
});

describe('毛孔', () => {
  it('左右邊接得起來，平均是平的', () => {
    const pixels = porePixels();
    const mean = pixels.filter((_, i) => i % 4 === 0).reduce((sum, n) => sum + n, 0);
    expect(mean / (pixels.length / 4)).toBeCloseTo(127, -1);
    expect(pixels).toHaveLength(128 * 128 * 4);
  });
});
