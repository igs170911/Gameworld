import type { Gait } from './people/performer';

/** 一步多長，踩下去多大聲 */
const STEP: Record<Gait, { readonly length: number; readonly loud: number }> = {
  walk: { length: 7.5, loud: 0.35 },
  run: { length: 10.8, loud: 0.6 },
  sprint: { length: 14, loud: 0.8 },
  sneak: { length: 5, loud: 0.08 },
};

/** 腳步聲：走多遠踩一步 */
export class Tread {
  private stride = 0;

  /** 這一格踩下去了，回傳多大聲；silent 是正在做動作或在半空中 */
  update(
    { speed, gait }: { speed: number; gait: Gait },
    dt: number,
    silent: boolean,
  ): number | null {
    this.stride += speed * dt;
    if (speed === 0) this.stride = 0;
    if (this.stride < STEP[gait].length || silent) return null;
    this.stride = 0;
    return STEP[gait].loud;
  }
}
