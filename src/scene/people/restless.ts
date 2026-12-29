import type { Gesture } from './performer';

/** 站多久沒動就做一個小動作：最少，和最多再加多少 */
const WAIT = { least: 6, more: 8 } as const;
const IDLE: readonly Gesture[] = ['look', 'shift', 'stretch', 'look', 'scratch'];

/** 站著沒事做的時候，會東張西望、換腳、伸懶腰 */
export class Restless {
  private wait: number = WAIT.least;
  private last: Gesture | null = null;

  constructor(private readonly random: () => number) {}

  /** still 是現在站著沒動、沒在做別的；回傳要開始做的動作 */
  update(dt: number, still: boolean): Gesture | null {
    if (!still) {
      this.wait = WAIT.least + WAIT.more * this.random();
      return null;
    }
    this.wait -= dt;
    if (this.wait > 0) return null;
    this.wait = WAIT.least + WAIT.more * this.random();
    const fresh = IDLE.filter((name) => name !== this.last);
    this.last = fresh[Math.floor(this.random() * fresh.length)] ?? null;
    return this.last;
  }
}
