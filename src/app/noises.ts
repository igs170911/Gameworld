import type { Fracas } from '../scene/fracas';
import type { Noise } from '../ui/sound';

/** 東西掉在地上、打到的聲音 */
export const LANDING: Record<Extract<Fracas, { kind: 'landed' }>['stuff'], Noise> = {
  wood: 'crash',
  metal: 'clang',
  soft: 'thud',
  china: 'thud',
  paper: 'draw',
};
/** 只有聲音，沒人會生氣 */
export const STREET = {
  whoosh: 'whoosh',
  alarm: 'alarm',
  honk: 'horn',
  crash: 'dent',
  pass: 'pass',
  blocked: 'thud',
  splash: 'splash',
  paddle: 'paddle',
  plop: 'plop',
  twang: 'twang',
  squirt: 'squirt',
} as const satisfies Record<string, Noise>;
