import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../src/rules/config';
import { discard, kong, newGame, settleClaims, winBySelf } from '../src/rules/game';
import { claimOptions, playerAt, turnOptions } from '../src/rules/options';
import { seededRandom } from '../src/rules/random';
import { cards, eaten, SMALL, table, thrown } from './helpers';

describe('發牌', () => {
  const game = newGame(DEFAULT_RULES, 2, seededRandom(7));

  it('120 張，莊家 14 張，其他人 13 張', () => {
    expect(game.players.map((p) => p.hand.length)).toEqual([13, 13, 14, 13]);
    expect(game.wall).toHaveLength(120 - 53);
    expect(game.turn).toBe(2);
  });
  it('每張牌只出現一次', () => {
    const all = [...game.wall, ...game.players.flatMap((p) => p.hand)];
    expect(new Set(all).size).toBe(120);
  });
  it('同一個種子發出同一局', () => {
    expect(newGame(DEFAULT_RULES, 2, seededRandom(7))).toEqual(game);
  });
  it.each([
    [{ players: 1 }, '兩個人'],
    [{ dealerCards: 13 }, '倍數'],
    [{ dealerCards: 1 }, '倍數'],
    [{ copies: 4 }, '不夠'],
  ])('不合理的規則 %o 會擋下來', (change, message) => {
    expect(() => newGame({ ...DEFAULT_RULES, ...change }, 0, seededRandom(1))).toThrow(message);
  });
});

describe('丟牌和吃牌', () => {
  const hands = [
    cards('馬馬馬馬馬馬馬'),
    cards('鼠牛虎兔龍蛇羊'),
    cards('鼠鼠牛虎兔龍蛇', 1),
    cards('鼠鼠鼠牛虎兔龍', 3),
  ];

  it('丟出去的牌離開手上、進牌河', () => {
    const start = table({ hands: [cards('鼠牛虎兔龍蛇馬羊'), [], [], []] });
    const card = cards('鼠')[0] ?? -1;
    const next = discard(start, card);
    expect(playerAt(next, 0).hand).not.toContain(card);
    expect(next.river).toEqual([{ card, from: 0 }]);
    expect(() => discard(next, card)).toThrow('不是出牌');
  });
  it('不能丟手上沒有的牌', () => {
    expect(() => discard(table({ hands: [cards('鼠')] }), 5)).toThrow('沒有這張');
  });
  it('沒人要，下家抽一張', () => {
    const next = settleClaims(table({ hands, phase: thrown('鼠', 0) }), []);
    expect(next.turn).toBe(1);
    expect(playerAt(next, 1).hand).toHaveLength(8);
    expect(next.wall).toHaveLength(2);
  });
  it('最後一家的下家是第一家', () => {
    expect(settleClaims(table({ hands, phase: thrown('雞', 3) }), []).turn).toBe(0);
  });
  it('兩張可以吃三張，三張可以吃四張，自己丟的不能吃', () => {
    const game = table({ hands, phase: thrown('鼠', 0) });
    expect([0, 1, 2, 3].map((s) => claimOptions(game, s))).toEqual([
      [],
      [],
      ['eat3'],
      ['eat4', 'eat3'],
    ]);
  });
  it('兩家都要吃，照順位給先輪到的人', () => {
    const next = settleClaims(table({ hands, phase: thrown('鼠', 0) }), [
      { seat: 3, action: 'eat4' },
      { seat: 2, action: 'eat3' },
    ]);
    expect(next.turn).toBe(2);
    expect(playerAt(next, 2).melds[0]?.cards).toHaveLength(3);
    expect(next.river).toEqual([]);
    expect(turnOptions(next)).toEqual({ win: false, kongs: [] });
  });
  it('吃四張要補抽一張', () => {
    const next = settleClaims(table({ hands, phase: thrown('鼠', 0) }), [
      { seat: 3, action: 'eat4' },
    ]);
    expect(playerAt(next, 3).hand).toHaveLength(5);
    expect(next.phase).toMatchObject({ name: 'act', fresh: true });
  });
  it('不能拿規則不允許的牌', () => {
    const game = table({ hands, phase: thrown('鼠', 0) });
    expect(() => settleClaims(game, [{ seat: 1, action: 'eat3' }])).toThrow('不能拿');
    expect(() => settleClaims(table({ hands }), [])).toThrow('沒有牌');
  });
  it('牌堆空了就不能吃四張；沒人要就流局', () => {
    const game = table({ hands, phase: thrown('鼠', 0), wall: [] });
    expect(claimOptions(game, 3)).toEqual(['eat3']);
    expect(settleClaims(game, []).phase).toMatchObject({ name: 'over', result: { winner: null } });
  });
});

describe('胡牌優先順序', () => {
  const hands = [[], cards('鼠鼠牛虎兔龍蛇'), cards('馬馬馬羊羊羊鼠', 2), []];
  const claims = [
    { seat: 1, action: 'eat3' },
    { seat: 2, action: 'win' },
  ] as const;

  it('預設胡牌優先', () => {
    const next = settleClaims(table({ hands, phase: thrown('鼠', 0) }), claims);
    expect(next.phase).toMatchObject({ name: 'over', result: { winner: 2, loser: 0 } });
  });
  it('可以改成完全照順位', () => {
    const rules = { ...SMALL, winPriority: 'order' } as const;
    expect(settleClaims(table({ hands, rules, phase: thrown('鼠', 0) }), claims).turn).toBe(1);
  });
});

describe('槓和自摸', () => {
  it('四張可以暗槓，再補一張', () => {
    const game = table({ hands: [cards('鼠鼠鼠鼠牛虎兔龍')] });
    expect(turnOptions(game).kongs).toEqual([0]);
    const next = kong(game, 0);
    expect(playerAt(next, 0).melds[0]).toMatchObject({ form: 'hidden', kind: 0 });
    expect(playerAt(next, 0).hand).toHaveLength(5);
  });
  it('吃過兩組一樣的三張，補槓只補一組', () => {
    const melds = [[eaten('鼠', 3), eaten('鼠', 6)]];
    const next = kong(table({ hands: [cards('鼠牛')], melds }), 0);
    expect(playerAt(next, 0).melds.map((m) => m.cards.length)).toEqual([4, 3]);
    expect(playerAt(next, 0).hand).toHaveLength(2);
  });
  it('不夠四張、或牌堆空了，都不能槓', () => {
    expect(() => kong(table({ hands: [cards('鼠鼠鼠牛虎兔龍蛇')] }), 0)).toThrow('不能槓');
    expect(turnOptions(table({ hands: [cards('鼠鼠鼠鼠牛虎兔龍')], wall: [] })).kongs).toEqual([]);
  });
  it('湊齊可以自摸，沒湊齊不行', () => {
    expect(winBySelf(table({ hands: [cards('鼠鼠鼠牛牛牛虎虎')] })).phase.name).toBe('over');
    expect(() => winBySelf(table({ hands: [cards('鼠鼠鼠牛牛牛虎兔')] }))).toThrow('還不能胡');
  });
  it('座位不存在會報錯', () => {
    expect(() => playerAt(table({ hands: [] }), 9)).toThrow('9 號');
  });
});
