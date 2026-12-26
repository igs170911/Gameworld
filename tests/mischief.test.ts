import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { attempt, moveSeeds, riskOf } from '../src/app/mischief';

describe('偷瓜子', () => {
  it('蹲著從背後來最安全，越常偷越危險', () => {
    const open = { behind: false, crouched: false, heat: 0 };
    const sneaky = { behind: true, crouched: true, heat: 0 };
    expect(riskOf(sneaky)).toBeLessThan(riskOf({ ...open, behind: true }));
    expect(riskOf({ ...open, behind: true })).toBeLessThan(riskOf(open));
    expect(riskOf({ ...sneaky, heat: 3 })).toBeGreaterThan(riskOf(sneaky));
    expect(riskOf({ ...open, heat: 99 })).toBeLessThan(1);
  });

  it('沒被抓到就拿走，被抓到要賠兩倍', () => {
    const how = { behind: false, crouched: false, heat: 0 };
    expect(attempt(how, () => 0.99)).toEqual({ caught: false, seeds: 8 });
    expect(attempt(how, () => 0)).toEqual({ caught: true, seeds: 8 });
  });

  it('瓜子總數不變，也不會偷到負的', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.nat(200), { minLength: 4, maxLength: 4 }),
        fc.nat(50),
        (before, n) => {
          const after = moveSeeds(before, { from: 1, to: 0, seeds: n });
          expect(after.reduce((a, b) => a + b)).toBe(before.reduce((a, b) => a + b));
          expect(Math.min(...after)).toBeGreaterThanOrEqual(0);
        },
      ),
    );
  });
});
