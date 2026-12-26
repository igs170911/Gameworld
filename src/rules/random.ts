import type { Random } from './types';

const STEP = 0x6d2b79f5;
const UINT32 = 0x1_0000_0000;
const SHIFT_A = 15;
const SHIFT_B = 7;
const SHIFT_C = 14;
const ODD = 61;

/** 可重現的亂數（mulberry32），同一個種子永遠得到同一局 */
export function seededRandom(seed: number): Random {
  let state = seed | 0;
  return () => {
    state = (state + STEP) | 0;
    let t = Math.imul(state ^ (state >>> SHIFT_A), 1 | state);
    t = (t + Math.imul(t ^ (t >>> SHIFT_B), ODD | t)) ^ t;
    return ((t ^ (t >>> SHIFT_C)) >>> 0) / UINT32;
  };
}

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (pool.length > 0) out.push(...pool.splice(Math.floor(random() * pool.length), 1));
  return out;
}
