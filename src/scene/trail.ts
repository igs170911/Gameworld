import { turnBetween } from './stride';

/** 手拖過鏡頭以後，幾秒內不要搶回來 */
const HOLD = { walking: 1.8, riding: 1.1 } as const;
/** 走路時鏡頭多快轉到背後、多快回到平視；騎車時多快 */
const SPEED = { walking: 1.5, level: 0.7, riding: 1.9 } as const;
/** 全速是多快 */
const FULL = 23;

interface Body {
  readonly heading: number;
  readonly speed: number;
  readonly riding: boolean;
}

/** 沒人拖的時候，鏡頭自己慢慢轉到背後。朝著鏡頭走就不轉，不然會一直繞圈 */
export class Trail {
  private hold = 0;

  /** 手正在拖鏡頭 */
  touch(): void {
    this.hold = 1;
  }

  /** 這一格鏡頭要多轉多少，和俯仰要留下多少 */
  follow(yaw: number, body: Body, dt: number): { turn: number; keep: number } {
    this.hold = Math.max(0, this.hold - dt / (body.riding ? HOLD.riding : HOLD.walking));
    const share = body.riding ? 1 : Math.min(1, body.speed / FULL);
    if (this.hold > 0 || share < 0.02) return { turn: 0, keep: 1 };
    const left = turnBetween(yaw, body.heading - Math.PI);
    if (body.riding) return { turn: left * (1 - Math.exp(-dt * SPEED.riding)), keep: 1 };
    const pull = Math.sin(left) * SPEED.walking * share;
    return { turn: pull * dt, keep: Math.exp(-dt * SPEED.level * share) };
  }
}
