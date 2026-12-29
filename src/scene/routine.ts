import type { Grip, Leg, Place, Stunt } from './parkour';
import { along } from './parkour';

/** 手抓上去、放開各要多久（跟整段動作比） */
const LET_GO = 0.12;

/** 手現在扶在哪、抓得多緊 */
export interface Hold extends Omit<Grip, 'span'> {
  readonly firm: number;
}

/** 照排好的動作一段一段做：翻牆一段，高的地方先攀住再爬上去 */
export class Routine {
  /** 換到下一段，回傳這段要做幾秒 */
  onLeg: (stunt: Stunt) => number = () => 1;
  private legs: readonly Leg[] = [];
  private seconds = 1;
  private time = 0;

  get active(): boolean {
    return this.legs.length > 0;
  }

  start(legs: readonly Leg[]): void {
    this.legs = legs;
    this.time = 0;
    if (legs[0]) this.seconds = Math.max(0.1, this.onLeg(legs[0].stunt));
  }

  stop(): void {
    this.legs = [];
  }

  /** 過了 dt 秒，人該在哪裡 */
  update(dt: number): Place | null {
    const [leg, ...rest] = this.legs;
    if (!leg) return null;
    this.time += dt;
    const share = this.time / this.seconds;
    if (share < 1) return along(leg, share);
    this.start(rest);
    return leg.to;
  }

  get hold(): Hold | null {
    const [leg] = this.legs;
    if (!leg) return null;
    const { span, ...hands } = leg.grip;
    const share = this.time / this.seconds;
    const firm = Math.min(1, (share - span[0]) / LET_GO, (span[1] - share) / LET_GO);
    return firm > 0 ? { ...hands, firm } : null;
  }
}
