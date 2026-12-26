import { describe, expect, it } from 'vitest';
import { describeWaits, handOrder, narrate, whatHappened } from '../src/app/narration';
import { discard, kong, settleClaims, winBySelf } from '../src/rules/game';
import type { Game } from '../src/rules/types';
import { cards, eaten, table, thrown } from './helpers';

const ids = (
  game: Game,
  choices: Parameters<typeof narrate>[2] = [],
  selected: number | null = null,
): string[] => narrate(game, 0, choices, selected).actions.map((a) => a.id);

describe('narrate 提示和按鈕', () => {
  it('輪到自己：可以胡、可以槓都有按鈕', () => {
    expect(ids(table({ hands: [cards('鼠鼠鼠牛牛牛虎虎')] }))).toEqual(['self-win', 'hint']);
    const four = table({ hands: [cards('鼠鼠鼠鼠牛虎兔龍')] });
    expect(narrate(four, 0, [], null).actions[0]?.label).toBe('暗槓 鼠');
    const more = table({ hands: [cards('鼠牛虎兔龍')], melds: [[eaten('鼠')]] });
    expect(narrate(more, 0, [], null).actions[0]?.label).toBe('補成 4 張 鼠');
  });
  it('選了牌就能丟', () => {
    const game = table({ hands: [cards('鼠牛虎兔龍蛇馬羊')] });
    expect(ids(game, [], 2)).toEqual(['discard']);
    expect(narrate(game, 0, [], 2).message).toContain('虎');
  });
  it('別人丟牌', () => {
    const game = table({ hands: [cards('鼠鼠'), [], []], phase: thrown('鼠', 2) });
    expect(narrate(game, 0, ['eat3'], null).message).toBe('阿嬤丟了鼠，你要嗎？');
    expect(ids(game, ['eat4', 'eat3'])).toEqual(['eat4', 'eat3', 'pass']);
    expect(narrate(game, 0, [], null)).toEqual({ message: '阿嬤丟了鼠', actions: [] });
  });
  it('輪到電腦、或結束了，沒有按鈕', () => {
    expect(narrate(table({ hands: [[], []], turn: 1 }), 0, [], null).message).toContain('阿舅');
    const over = winBySelf(table({ hands: [cards('鼠鼠鼠牛牛牛虎虎')] }));
    expect(ids(over)).toEqual([]);
    expect(describeWaits(over, 0, null)).toBe('');
  });
  it('抽到的牌寫出來，也排在最後', () => {
    const hand = cards('豬鼠牛');
    const phase = { name: 'act', drawn: hand[1] ?? 0, fresh: true } as const;
    const game = table({ hands: [hand], phase });
    expect(narrate(game, 0, [], null).message).toContain('抽到鼠');
    expect(handOrder(game, 0)).toEqual([1, 11, 0]);
  });
});

describe('聽牌提示', () => {
  it('等別人時顯示聽什麼、剩幾張', () => {
    const game = table({ hands: [cards('鼠鼠鼠牛牛牛虎'), []], turn: 1 });
    expect(describeWaits(game, 0, null)).toBe('聽 虎（剩 9）');
  });
  it('選了要丟的牌，先告訴你丟了會聽什麼', () => {
    const game = table({ hands: [cards('鼠鼠鼠牛牛虎虎兔')] });
    expect(describeWaits(game, 0, null)).toBe('');
    expect(describeWaits(game, 0, 3)).toBe('丟這張就聽 牛（剩 8）、虎（剩 8）');
    expect(describeWaits(game, 0, 0)).toBe('');
  });
});

describe('whatHappened 剛剛發生什麼', () => {
  const hands = [cards('馬馬馬馬羊羊羊雞'), cards('鼠鼠鼠牛虎兔龍'), [], []];
  const claim = table({ hands, phase: thrown('鼠', 0) });
  it.each([
    ['eat3', settleClaims(claim, [{ seat: 1, action: 'eat3' }])],
    ['eat4', settleClaims(claim, [{ seat: 1, action: 'eat4' }])],
    ['draw', settleClaims(claim, [])],
    ['drawn-game', settleClaims({ ...claim, wall: [] }, [])],
  ] as const)('%s', (what, after) => {
    expect(whatHappened(claim, after).what).toBe(what);
  });
  it('自己的回合', () => {
    const mine = table({ hands });
    expect(whatHappened(mine, discard(mine, 6)).what).toBe('discard');
    expect(whatHappened(mine, kong(mine, 6)).what).toBe('hidden');
    const more = table({ hands: [cards('鼠牛')], melds: [[eaten('鼠')]] });
    expect(whatHappened(more, kong(more, 0)).what).toBe('added');
    const win = table({ hands: [cards('鼠鼠鼠牛牛牛虎虎')] });
    expect(whatHappened(win, winBySelf(win))).toEqual({ what: 'win', seat: 0 });
  });
});
