import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { countKinds, distance, usefulKinds } from '../src/rules/hand';
import { cards } from './helpers';

const far = (text: string, sets = 2): number => distance(countKinds(cards(text)), sets);

describe('distance 還差幾張', () => {
  it.each([
    ['鼠鼠鼠牛牛牛虎虎', 0],
    ['鼠鼠鼠鼠鼠牛牛牛', 0],
    ['鼠鼠鼠鼠鼠鼠鼠鼠', 0],
    ['鼠鼠鼠牛牛虎虎兔', 1],
    ['鼠鼠鼠鼠牛牛牛虎', 1],
    ['鼠牛虎兔龍蛇馬羊', 5],
  ])('%s 差 %i 張', (text, expected) => {
    expect(far(text)).toBe(expected);
  });

  it('只剩一對要湊時，兩張一樣就胡', () => {
    expect(far('鼠鼠', 0)).toBe(0);
    expect(far('鼠牛', 0)).toBe(1);
  });

  it('跟胡牌的定義一致：只有一種除以三餘二，其他都整除', async () => {
    const hand = fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 8, maxLength: 8 });
    await fc.assert(
      fc.property(hand, (kinds) => {
        const counts = countKinds(kinds);
        const rest = counts.map((n) => n % 3).filter((n) => n > 0);
        expect(distance(counts, 2) === 0).toBe(rest.length === 1 && rest[0] === 2);
      }),
    );
  });

  it('多拿一張牌最多只會近一步，也不會變遠', async () => {
    const hand = fc.array(fc.integer({ min: 0, max: 11 }), { minLength: 13, maxLength: 13 });
    await fc.assert(
      fc.property(hand, fc.integer({ min: 0, max: 11 }), (kinds, extra) => {
        const before = distance(countKinds(kinds), 4);
        const after = distance(countKinds([...kinds, extra]), 4);
        expect(before - after).toBeGreaterThanOrEqual(0);
        expect(before - after).toBeLessThanOrEqual(1);
      }),
    );
  });
});

describe('usefulKinds 聽什麼牌', () => {
  it('兩對對碰，兩種都聽', () => {
    expect(usefulKinds(countKinds(cards('鼠鼠鼠牛牛虎虎')), 2)).toEqual([1, 2]);
  });
  it('單吊只聽一種', () => {
    expect(usefulKinds(countKinds(cards('鼠鼠鼠牛牛牛虎')), 2)).toEqual([2]);
  });
});
