import type { Random, Seat } from '../rules/types';

/** 偷的時候的情況 */
export interface Attempt {
  /** 站在對方背後 */
  readonly behind: boolean;
  readonly crouched: boolean;
  /** 最近偷過幾次，大家會越來越小心 */
  readonly heat: number;
}
export interface Outcome {
  readonly caught: boolean;
  /** 偷到幾顆瓜子；被抓到就是要賠幾顆 */
  readonly seeds: number;
}
/** 從哪家拿、拿幾顆 */
export interface Move {
  readonly from: Seat;
  readonly to: Seat;
  readonly seeds: number;
}

const RISK = { base: 0.72, behind: 0.32, crouched: 0.26, heat: 0.12, least: 0.05, most: 0.95 };
const LOOT = { least: 4, more: 5 };
/** 被抓到要賠幾倍 */
const FINE = 2;

export function riskOf({ behind, crouched, heat }: Attempt): number {
  const risk =
    RISK.base -
    (behind ? RISK.behind : 0) -
    (crouched ? RISK.crouched : 0) +
    Math.max(0, heat) * RISK.heat;
  return Math.min(RISK.most, Math.max(RISK.least, risk));
}

/** 伸手去偷。蹲著從背後來最不容易被發現 */
export function attempt(how: Attempt, random: Random): Outcome {
  const caught = random() < riskOf(how);
  const seeds = LOOT.least + Math.floor(random() * LOOT.more);
  return { caught, seeds: caught ? seeds * FINE : seeds };
}

/** 瓜子搬家：不能拿超過對方有的，總數不變 */
export function moveSeeds(scores: readonly number[], { from, to, seeds }: Move): readonly number[] {
  const moved = Math.min(seeds, Math.max(0, scores[from] ?? 0));
  return scores.map((n, seat) => n + (seat === to ? moved : 0) - (seat === from ? moved : 0));
}
