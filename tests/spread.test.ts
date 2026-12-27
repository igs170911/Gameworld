import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Balloon } from '../src/ui/spread';
import { spread } from '../src/ui/spread';

const at = (x: number, bottom: number): Balloon => ({ x, bottom, width: 100, height: 30 });
const overlaps = (a: Balloon, b: Balloon): boolean =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
  a.bottom > b.bottom - b.height &&
  b.bottom > a.bottom - a.height;

describe('對話泡泡', () => {
  it('沒疊到就不動', () => {
    const apart = [at(60, 200), at(200, 200), at(340, 200)];
    expect(spread(apart, 0)).toEqual(apart);
  });

  it('疊到就往上移', () => {
    expect(spread([at(100, 200), at(150, 190)], 0)[1]).toEqual(at(150, 164));
  });

  it('上面沒位子就放到下面', () => {
    expect(spread([at(100, 60), at(150, 60)], 20)[1]).toEqual(at(150, 96));
  });

  it('怎麼放三個都不會疊在一起', async () => {
    const balloon = fc.record({
      x: fc.integer({ min: 0, max: 390 }),
      bottom: fc.integer({ min: 100, max: 450 }),
      width: fc.integer({ min: 40, max: 360 }),
      height: fc.integer({ min: 28, max: 60 }),
    });
    await fc.assert(
      fc.property(fc.array(balloon, { minLength: 3, maxLength: 3 }), (three) => {
        const [a, b, c] = spread(three, 50);
        if (!a || !b || !c) throw new Error('少了泡泡');
        expect(overlaps(a, b) || overlaps(b, c) || overlaps(a, c)).toBe(false);
      }),
    );
  });
});
