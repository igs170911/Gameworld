import type { Rules } from './types';

export const KINDS = 12;
export const ZODIAC = [
  '鼠',
  '牛',
  '虎',
  '兔',
  '龍',
  '蛇',
  '馬',
  '羊',
  '猴',
  '雞',
  '狗',
  '豬',
] as const;

/** 想調整玩法，改這裡就好 */
export const DEFAULT_RULES: Rules = {
  players: 4,
  dealerCards: 14,
  copies: 10,
  winPriority: 'first',
  nextDealer: 'winner',
  score: { base: 10, hiddenKong: 5, selfDraw: 5, dealerPenalty: 5 },
};

export function assertRules(rules: Rules): void {
  if (rules.players < 2) throw new RangeError('至少要兩個人');
  if (rules.dealerCards < 2 || rules.dealerCards % 3 !== 2) {
    throw new RangeError('莊家張數要是 3 的倍數加 2，不然湊不成牌');
  }
  const dealt = rules.dealerCards + (rules.players - 1) * (rules.dealerCards - 1);
  if (rules.copies * KINDS <= dealt) throw new RangeError('牌不夠發');
}
