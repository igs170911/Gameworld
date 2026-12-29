import { depthAt, floatAt } from './pond';
import type { Spot } from './terrain';

/** 水多深就踩不到底，要用游的；退到多淺才站起來 */
const DEEP = { swim: 12, stand: 10.5 } as const;
/** 漂著的時候，腳底在水面下多深；潛下去再深多少 */
const DRAUGHT = 13.4;
const DIVE = 7.5;
/** 趴平的身體比腳底高多少 */
const FLAT = 9;
/** 一口氣憋幾秒、浮上來幾秒吸飽 */
const AIR = { out: 14, back: 3 } as const;
/** 水的阻力：剩幾成速度；衝刺也快不過這個 */
const DRAG = { swim: 0.52, dive: 0.42, most: 15 } as const;

/** 在水裡：涉水、游、潛水。沒有畫面，可以直接測試 */
export class Swim {
  /** 踩不到底，正在游 */
  on = false;
  /** 剩多少氣，1 是飽的 */
  air = 1;
  depth = 0;
  private diving = false;

  get under(): boolean {
    return this.on && this.diving;
  }

  /** 潛下去、浮上來；沒氣了潛不下去 */
  dive(down: boolean): void {
    this.diving = down && this.on && this.air > 0.2;
  }

  /** 走一格；回傳身體漂在多高，踩得到底就是 null */
  update(at: Spot, dt: number): number | null {
    this.depth = depthAt(at);
    this.on = this.depth > (this.on ? DEEP.stand : DEEP.swim);
    this.air = Math.min(1, Math.max(0, this.air + (this.under ? -dt / AIR.out : dt / AIR.back)));
    if (this.air === 0 || !this.on) this.diving = false;
    if (!this.on) return null;
    // 潛水時人是趴平的，離腳底的高度很遠，可以貼著塘底
    return this.diving ? floatAt(at, DRAUGHT + DIVE - FLAT) - FLAT : floatAt(at, DRAUGHT);
  }

  /** 在水裡能走多快 */
  slow(speed: number): number {
    if (this.on) return Math.min(DRAG.most, speed * (this.diving ? DRAG.dive : DRAG.swim));
    return speed * (1 - (0.55 * this.depth) / DEEP.swim);
  }
}
