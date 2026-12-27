import { describe, expect, it } from 'vitest';
import { playOut } from '../src/app/session';
import { DEFAULT_RULES } from '../src/rules/config';
import { newGame } from '../src/rules/game';
import { seededRandom } from '../src/rules/random';
import { layoutHand } from '../src/scene/handLayout';
import { layoutTable, scatter, TABLE_RADIUS } from '../src/scene/layout';
import { cards, eaten, table } from './helpers';

describe('牌桌擺位', () => {
  it('整局下來，每張牌都有位置，而且攤開的牌都在桌面上', () => {
    const random = seededRandom(3);
    for (const game of playOut(newGame(DEFAULT_RULES, 0, random), { level: 'normal', random })) {
      const poses = layoutTable(game);
      expect(poses.size).toBe(120);
      const mine = new Set(game.players[0]?.hand);
      for (const [card, { at, scale }] of poses) {
        expect(at.every(Number.isFinite)).toBe(true);
        if (mine.has(card) && game.phase.name !== 'over') expect(scale).toBe(0);
        else expect(Math.hypot(at[0], at[2])).toBeLessThan(TABLE_RADIUS);
      }
    }
  });

  it('別人的暗槓蓋著，自己的留一張看得到', () => {
    const hidden = { form: 'hidden', kind: 0, cards: cards('鼠鼠鼠鼠') } as const;
    const game = table({
      hands: [[], []],
      melds: [[hidden], [{ ...hidden, cards: cards('牛牛牛牛') }]],
    });
    const poses = layoutTable(game);
    const faceUp = (ids: number[]): number =>
      ids.filter((id) => (poses.get(id)?.turn[0] ?? 0) < 0).length;
    expect(faceUp(cards('鼠鼠鼠鼠'))).toBe(1);
    expect(faceUp(cards('牛牛牛牛'))).toBe(0);
  });

  it('離開位子的人，手牌蓋在桌上；掀桌後 120 張都掉在地上', () => {
    const game = newGame(DEFAULT_RULES, 0, seededRandom(5));
    const poses = layoutTable(game, new Set([2]));
    const facing = (seat: number): number[] =>
      (game.players[seat]?.hand ?? []).map((card) => poses.get(card)?.turn[0] ?? 0);
    expect(facing(2).every((turn) => turn > 1.5)).toBe(true);
    expect(facing(1).every((turn) => turn < 1)).toBe(true);
    const spilt = [...scatter(game).values()];
    expect(spilt).toHaveLength(120);
    expect(spilt.every(({ at }) => at[1] < -6)).toBe(true);
  });

  it('吃來的牌全部攤開', () => {
    const meld = eaten('鼠');
    const poses = layoutTable(table({ hands: [[]], melds: [[meld]] }));
    expect(meld.cards.every((id) => (poses.get(id)?.turn[0] ?? 0) < 0)).toBe(true);
  });
});

describe('手牌排列', () => {
  it.each([
    [320, 568],
    [390, 760],
    [430, 932],
    [844, 390],
    [1280, 800],
  ])('%i×%i：14 張都在畫面內、不重疊、好點', (width, height) => {
    const area = layoutHand(width, height, 14);
    for (const slot of area.slots) {
      expect(slot.left).toBeGreaterThanOrEqual(0);
      expect(slot.left + slot.width).toBeLessThanOrEqual(width);
      expect(slot.top + slot.height).toBeLessThanOrEqual(area.height);
      expect(slot.width).toBeGreaterThanOrEqual(34);
    }
    const keys = new Set(area.slots.map((s) => `${s.left},${s.top}`));
    expect(keys.size).toBe(14);
    expect(area.height).toBeLessThan(height * 0.4);
  });

  it('牌變少時大小不變，貼著下緣', () => {
    const few = layoutHand(390, 760, 5);
    const full = layoutHand(390, 760, 14);
    expect(few.slots[0]?.width).toBe(full.slots[0]?.width);
    expect(few.slots[0]?.top).toBe(full.slots[7]?.top);
  });
});
