import { apartFrom, keepClear } from './collide';
import type { Gait } from './people/performer';
import { depthAt, floatAt } from './pond';
import { headingFor } from './route';
import type { Spot } from './terrain';

/** 水多深就不敢再下去 */
const WADE = 3;
/** 水裡的人漂多高：躺著、站著 */
const DRAUGHT = 13.4;

/** 會自己走路的人 */
export abstract class Legs {
  abstract at: Spot;
  abstract heading: number;
  speed = 0;
  gait: Gait = 'walk';

  /** 腳比地板高多少；掉到水裡就漂著 */
  get lift(): number {
    return floatAt(this.at, DRAUGHT);
  }

  /** 往那裡走一步，繞過桌子、不踩到人 */
  protected walk(goal: Spot, dt: number, foe: Spot, pace: number): void {
    const left = Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
    if (left < 0.1) return;
    const [ux, uz] = headingFor(this.at, goal);
    const step = Math.min(left, pace * dt);
    this.heading = Math.atan2(ux, uz);
    const next = { x: this.at.x + ux * step, z: this.at.z + uz * step };
    const goto = keepClear(apartFrom(foe, next));
    // 只有你會游泳，別人追到水邊就停下來
    if (depthAt(goto) > Math.max(WADE, depthAt(this.at))) return;
    this.at = goto;
  }

  /** 不要跟這個人疊在一起 */
  keepOff(spot: Spot): void {
    const clear = apartFrom(spot, this.at);
    if (clear !== this.at) this.at = keepClear(clear);
  }

  /** 轉過去面對 */
  protected face({ x, z }: Spot): void {
    this.heading = Math.atan2(x - this.at.x, z - this.at.z);
  }
}
