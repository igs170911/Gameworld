import { describe, expect, it } from 'vitest';
import { settleClaims, winBySelf } from '../src/rules/game';
import { nextDealer } from '../src/rules/scoring';
import type { Game, Meld } from '../src/rules/types';
import { cards, SMALL, table, thrown } from './helpers';

const ready = cards('鼠鼠鼠牛牛牛虎', 1);
const kong: Meld = { form: 'hidden', kind: 0, cards: cards('鼠鼠鼠鼠') };
const deltaOf = (game: Game): readonly number[] =>
  game.phase.name === 'over' ? game.phase.result.delta : [];

describe('計分', () => {
  it('閒家丟牌給人胡，只有丟的人付基本分', () => {
    const game = table({ hands: [[], ready, [], []], phase: thrown('虎', 2) });
    expect(deltaOf(settleClaims(game, [{ seat: 1, action: 'win' }]))).toEqual([0, 10, -10, 0]);
  });
  it('莊家丟牌給人胡，多付 5', () => {
    const game = table({ hands: [[], ready, [], []], phase: thrown('虎', 0) });
    expect(deltaOf(settleClaims(game, [{ seat: 1, action: 'win' }]))).toEqual([-15, 15, 0, 0]);
  });
  it('自摸加 5，每家都付，莊家再多付 5', () => {
    const game = table({ hands: [[], [], [...ready, ...cards('虎')], []], turn: 2 });
    expect(deltaOf(winBySelf(game))).toEqual([-20, -15, 50, -15]);
  });
  it('一組暗槓加 5', () => {
    const game = table({ hands: [cards('牛牛牛虎虎'), [], [], []], melds: [[kong], [], [], []] });
    expect(deltaOf(winBySelf(game))).toEqual([60, -20, -20, -20]);
  });
});

describe('下一局的莊家', () => {
  const won = winBySelf(table({ hands: [[], [], [...ready, ...cards('虎')], []], turn: 2 }));
  it('贏的人當莊', () => {
    expect(nextDealer(won)).toBe(2);
  });
  it('可以改成輪流當莊', () => {
    expect(nextDealer({ ...won, rules: { ...SMALL, nextDealer: 'rotate' } })).toBe(1);
  });
  it('流局莊家不變；沒打完不能問', () => {
    const drawn = settleClaims(
      table({ hands: [[], [], [], []], wall: [], phase: thrown('虎', 1) }),
      [],
    );
    expect(nextDealer(drawn)).toBe(0);
    expect(() => nextDealer(table({ hands: [] }))).toThrow('還沒結束');
  });
});
