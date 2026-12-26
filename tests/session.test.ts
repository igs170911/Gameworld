import { describe, expect, it } from 'vitest';
import { chooseClaim, chooseDiscard, chooseMove } from '../src/ai/player';
import type { Brain } from '../src/ai/player';
import { answerPrompt, computerMove, playOut, promptFor } from '../src/app/session';
import { DEFAULT_RULES } from '../src/rules/config';
import { newGame } from '../src/rules/game';
import { kindOf } from '../src/rules/hand';
import { seededRandom } from '../src/rules/random';
import { unseenKinds } from '../src/rules/view';
import type { Game } from '../src/rules/types';
import { cards, constant, eaten, table, thrown } from './helpers';

const brain: Brain = { level: 'normal', random: constant(0) };

const cardTotal = (g: Game): number =>
  new Set([
    ...g.wall,
    ...g.river.map((d) => d.card),
    ...g.players.flatMap((p) => [...p.hand, ...p.melds.flatMap((m) => m.cards)]),
  ]).size;

describe('電腦打完整局', () => {
  it.each(['easy', 'normal'] as const)('%s：每一步都沒有少牌多牌，分數加起來是零', (level) => {
    for (let seed = 0; seed < 15; seed++) {
      const random = seededRandom(seed);
      const history = playOut(newGame(DEFAULT_RULES, seed % 4, random), { level, random });
      expect(history.every((g) => cardTotal(g) === 120)).toBe(true);
      const last = history.at(-1);
      const delta = last?.phase.name === 'over' ? last.phase.result.delta : [1];
      expect(delta.reduce((a, b) => a + b, 0)).toBe(0);
    }
  });
});

describe('電腦的選擇', () => {
  it('丟孤張，不拆對子', () => {
    const game = table({ hands: [cards('鼠鼠鼠牛牛虎虎兔')] });
    expect(kindOf(chooseDiscard(game, brain))).toBe(3);
  });
  it('能胡就胡、能槓就槓，但不會為了槓拆掉胡牌', () => {
    expect(chooseMove(table({ hands: [cards('鼠鼠鼠牛牛牛虎虎')] }), brain).type).toBe('win');
    expect(chooseMove(table({ hands: [cards('鼠鼠鼠鼠牛虎兔龍')] }), brain).type).toBe('kong');
    const melds = [[eaten('鼠')]];
    expect(computerMove(table({ hands: [cards('鼠鼠牛牛虎')], melds }), brain).phase.name).toBe(
      'claim',
    );
  });
  it('手上沒牌會報錯', () => {
    expect(() => chooseDiscard(table({ hands: [[]] }), brain)).toThrow('沒有牌');
  });
  it('輕鬆模式有時會放過', () => {
    const game = table({ hands: [[], cards('鼠鼠牛虎兔龍蛇')], phase: thrown('鼠', 0) });
    expect(chooseClaim(game, 1, brain)).toBe('eat3');
    expect(chooseClaim(game, 1, { ...brain, level: 'easy' })).toBeNull();
  });
  it('看不到別家的暗槓', () => {
    const hidden = { form: 'hidden', kind: 0, cards: cards('鼠鼠鼠鼠') } as const;
    const game = table({ hands: [[], cards('牛')], melds: [[hidden], []] });
    expect(unseenKinds(game, 1).slice(0, 2)).toEqual([10, 9]);
    expect(unseenKinds(game, 0)[0]).toBe(6);
  });
});

describe('問你要不要', () => {
  const pair = cards('鼠鼠牛虎兔龍蛇');
  const other = cards('鼠鼠牛虎兔龍蛇', 2);
  it('輪得到你才問，不要就給後面的人', () => {
    const game = table({ hands: [pair, [], other, cards('鼠', 7)], phase: thrown('鼠', 3) });
    const prompt = promptFor(game, 0, brain);
    expect(prompt.choices).toEqual(['eat3']);
    expect(answerPrompt(game, 0, prompt, 'eat3').turn).toBe(0);
    expect(answerPrompt(game, 0, prompt, null).turn).toBe(2);
  });
  it('前面有人要吃就不問你', () => {
    const game = table({ hands: [pair, [], other, []], phase: thrown('鼠', 1) });
    expect(promptFor(game, 0, brain).choices).toEqual([]);
  });
  it('不是吃牌的時候沒有選項', () => {
    expect(promptFor(table({ hands: [pair, [], [], []] }), 0, brain).choices).toEqual([]);
  });
});
