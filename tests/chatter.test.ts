import { describe, expect, it } from 'vitest';
import { remarkOnScores, remarksOn, someone, speak } from '../src/app/chatter';
import { LINES } from '../src/app/lines';
import { reactTo } from '../src/app/touches';
import { seededRandom } from '../src/rules/random';
import type { Game } from '../src/rules/types';
import { cards, constant, eaten, table, thrown } from './helpers';

const over = (winner: number | null, loser: number | null): Game =>
  table({
    hands: [[], [], [], []],
    phase: { name: 'over', result: { winner, loser, winningCard: null, delta: [0, 0, 0, 0] } },
  });

describe('家人說的話', () => {
  it('每個人每種情境都有話講，而且不長，泡泡放得下', () => {
    for (const lines of LINES) {
      for (const list of Object.values(lines)) {
        expect(list.length).toBeGreaterThan(0);
        for (const text of list) expect(text.length).toBeLessThanOrEqual(18);
      }
    }
  });

  it('提到的牌會換成生肖', () => {
    const { text } = speak(1, 'threw', constant(0), cards('虎')[0]);
    expect(text).toBe('虎給你們啦');
    expect(speak(1, 'eat', constant(0.99)).text).toBe('等這張等很久了');
  });

  it('排除某人時不會選到他', () => {
    const random = seededRandom(1);
    for (let i = 0; i < 50; i++) expect(someone(random, 2)).not.toBe(2);
  });

  it('胡牌：贏的人先開心，放槍的人懊惱', () => {
    const [first, second] = remarksOn(over(3, 1), 'win', 3, constant(0));
    expect(first).toMatchObject({ seat: 3, mood: 'laugh' });
    expect(second).toMatchObject({ seat: 1, mood: 'surprise' });
    expect(remarksOn(over(0, null), 'win', 0, constant(0))).toHaveLength(2);
    expect(remarksOn(over(null, null), 'drawn-game', 0, constant(0))).toHaveLength(1);
  });

  it('你丟牌、你吃牌，有時候會有人回話', () => {
    const game = table({ hands: [[], [], [], []], phase: thrown('虎', 0) });
    expect(remarksOn(game, 'discard', 0, constant(0))[0]?.text).toContain('虎');
    expect(remarksOn(game, 'discard', 0, constant(0.9))).toEqual([]);
    expect(remarksOn(game, 'eat3', 0, constant(0))).toHaveLength(1);
    expect(remarksOn(game, 'eat3', 0, constant(0.9))).toEqual([]);
  });

  it('家人吃牌一定會講話，講的是吃到的那種', () => {
    const game = table({ hands: [[], [], [], []], melds: [[], [], [eaten('羊')], []] });
    expect(remarksOn(game, 'eat3', 2, constant(0.5))[0]?.text).toBe('羊給阿嬤');
  });

  it('差一張就胡的人會得意，不然只說丟了什麼', () => {
    const near = [[], cards('鼠鼠鼠牛牛牛虎'), [], []];
    const far = [[], cards('鼠牛虎兔龍蛇馬'), [], []];
    const phase = thrown('豬', 1);
    expect(remarksOn(table({ hands: near, phase }), 'discard', 1, constant(0))[0]?.mood).toBe(
      'laugh',
    );
    expect(remarksOn(table({ hands: far, phase }), 'discard', 1, constant(0))[0]?.text).toContain(
      '豬',
    );
  });

  it('抽牌：你吃了三組大家會緊張，牌快沒了也會提醒', () => {
    const melds = [[eaten('鼠'), eaten('牛'), eaten('虎')]];
    const hands = [[], [], [], []];
    expect(remarksOn(table({ hands, melds }), 'draw', 0, constant(0))).toHaveLength(1);
    expect(remarksOn(table({ hands }), 'draw', 0, constant(0))).toEqual([]);
    expect(remarksOn(table({ hands }), 'draw', 1, constant(0))[0]?.mood).toBe('worry');
    const wall = cards('鼠牛虎兔龍蛇馬羊猴雞狗豬', 5);
    expect(remarksOn(table({ hands, wall }), 'draw', 0, constant(0))).toHaveLength(1);
  });

  it('開局聊輸贏：平手不講，有輸贏才講', () => {
    expect(remarkOnScores([100, 100, 100, 100], constant(0))).toBeNull();
    expect(remarkOnScores([100, 130, 90, 80], constant(0))?.seat).toBe(1);
    expect(remarkOnScores([100, 130, 90, 80], constant(0.9))?.seat).toBe(3);
  });
});

describe('摸家裡的東西', () => {
  it('杯子空了會提醒去倒茶，電扇和電視說出狀態', () => {
    const random = constant(0);
    expect(reactTo({ thing: 'cup', full: true }, random).note).toContain('茶');
    expect(reactTo({ thing: 'cup', full: false }, random).note).toContain('空');
    expect(reactTo({ thing: 'fan', on: true }, random).note).toContain('開');
    expect(reactTo({ thing: 'fan', on: false }, random).note).toContain('關');
    expect(reactTo({ thing: 'tv', channel: '歌仔戲' }, random).note).toContain('歌仔戲');
  });
  it('其他東西都有反應', () => {
    for (const thing of [
      'orange',
      'pot',
      'seeds',
      'packet',
      'calendar',
      'fu',
      'couplet',
      'window',
      'lantern',
      'sofa',
      'cabinet',
    ] as const) {
      expect(reactTo({ thing }, constant(0.5)).note).not.toBe('');
    }
  });
});
