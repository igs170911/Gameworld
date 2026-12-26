import { KINDS } from './config';
import type { CardId, Kind, Player, Rules } from './types';

/** 每種動物各有幾張，固定 12 格 */
export type Counts = readonly number[];

export const kindOf = (card: CardId): Kind => card % KINDS;

export function countKinds(cards: readonly CardId[]): Counts {
  const counts = new Array<number>(KINDS).fill(0);
  for (const card of cards) counts[kindOf(card)] = (counts[kindOf(card)] ?? 0) + 1;
  return counts;
}

export const countOf = (counts: Counts, kind: Kind): number => counts[kind] ?? 0;

export const adjust = (counts: Counts, kind: Kind, by: number): Counts =>
  counts.map((n, i) => (i === kind ? n + by : n));

export const setsNeeded = (rules: Rules, player: Player): number =>
  (rules.dealerCards - 2) / 3 - player.melds.length;

function setCosts(count: number): number[] {
  const costs = new Array<number>(Math.floor(count / 3)).fill(0);
  if (count % 3 > 0) costs.push(3 - (count % 3));
  return costs;
}

function distanceWithPair(counts: Counts, sets: number, pair: Kind): number {
  const have = countOf(counts, pair);
  const costs = adjust(counts, pair, -Math.min(2, have))
    .flatMap(setCosts)
    .sort((a, b) => a - b)
    .slice(0, sets);
  const missingSets = sets - costs.length;
  return Math.max(0, 2 - have) + costs.reduce((a, b) => a + b, 0) + missingSets * 3;
}

/** 還差幾張才能湊成「sets 組三張加一對」；0 就是胡了 */
export function distance(counts: Counts, sets: number): number {
  return Math.min(...counts.map((_, pair) => distanceWithPair(counts, sets, pair)));
}

/** 拿到哪幾種牌會更接近胡牌 */
export function usefulKinds(counts: Counts, sets: number): Kind[] {
  const now = distance(counts, sets);
  return counts.flatMap((_, kind) => (distance(adjust(counts, kind, 1), sets) < now ? [kind] : []));
}

export const sortHand = (hand: readonly CardId[]): CardId[] =>
  [...hand].sort((a, b) => kindOf(a) - kindOf(b) || a - b);
