export interface Note {
  readonly pitch: number;
  readonly at: number;
  readonly length: number;
}
/** 沙沙聲：第幾秒開始、多長、多高、多大聲 */
type Hiss = readonly [at: number, length: number, pitch: number, volume: number];
interface Recipe {
  readonly hiss?: readonly Hiss[];
  readonly notes?: readonly Note[];
  /** 音符多大聲 */
  readonly volume?: number;
}

/** 沒有錄音、用合成的聲音 */
export type Synthesized =
  'ring' | 'boom' | 'bell' | 'shutter' | 'splash' | 'paddle' | 'plop' | 'twang' | 'squirt';

export const SYNTH: Readonly<Record<Synthesized, Recipe>> = {
  ring: {
    notes: [
      { pitch: 988, at: 0, length: 0.2 },
      { pitch: 1319, at: 0.1, length: 0.35 },
    ],
  },
  boom: { hiss: [0.1, 1.7, 3.3].map((at) => [at, 0.7, 180, 0.7]) },
  bell: { notes: [0, 0.09, 0.32, 0.41].map((at) => ({ pitch: 2350, at, length: 0.3 })) },
  shutter: { hiss: [0, 0.09].map((at) => [at, 0.04, 5200, 0.5]) },
  // 撲通跳下去
  splash: {
    hiss: [
      [0, 0.75, 260, 0.5],
      [0, 0.75, 900, 0.5],
      [0, 0.75, 2600, 0.5],
      [0.12, 0.9, 1500, 0.35],
    ],
  },
  // 手划過去
  paddle: { hiss: [[0, 0.32, 1100, 0.16]] },
  // 東西掉進水裡
  plop: {
    hiss: [
      [0, 0.28, 620, 0.5],
      [0.05, 0.4, 1700, 0.22],
    ],
  },
  // 皮筋彈回去
  twang: {
    hiss: [[0, 0.07, 1900, 0.5]],
    notes: [
      { pitch: 190, at: 0, length: 0.16 },
      { pitch: 128, at: 0.02, length: 0.12 },
    ],
    volume: 0.3,
  },
  squirt: { hiss: [[0, 0.11, 4600, 0.05]] },
};
