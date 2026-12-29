import type { Gait } from './people/performer';
import { PACE } from './people/performer';

/** 每秒加快、減慢多少：起步要一點時間，放手馬上收腳 */
const GAIN = { start: 46, stop: 78 } as const;
/** 每秒最多轉多少；跑越快彎越大 */
const TURN = { still: 13, running: 5.6 } as const;
/** 快轉到了就放慢，不會頓一下 */
const SETTLE = 14;
/** 推多少以下當作沒推；推到這裡是走路最快，再推就跑起來 */
const PUSH = { dead: 0.08, walk: 0.8 } as const;
/** 剛推出去就有的速度，跟走路最快比 */
const AMBLE = 0.4;
/** 跑超過多快換成跑步的動作；慢下來要更慢才換回來，不會一直切換 */
const JOG = { up: 17, down: 14.5 } as const;
const SPRINT = { up: 30, down: 26 } as const;
/** 偏這麼多（弧度）以內照常走，超過這麼多就先轉身再走 */
const PIVOT = { free: 0.7, full: 2 } as const;
/** 轉身的時候還剩多少速度 */
const SHUFFLE = 0.12;

/** 想往哪裡走、走多快 */
export interface Wish {
  readonly heading: number;
  readonly speed: number;
}

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));
const mix = (a: number, b: number, share: number): number => a + (b - a) * clamp(share, 0, 1);

/** 從一個方向轉到另一個方向，最近要轉多少 */
export function turnBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** 搖桿推多少，想走多快：輕推慢慢走，推到底用跑的 */
export function speedFor(push: number, crouched: boolean, sprinting = false): number {
  if (push < PUSH.dead) return 0;
  const share = Math.min(1, push / PUSH.walk);
  if (crouched) return PACE.sneak * share;
  if (sprinting) return PACE.sprint * share;
  const walk = PACE.walk * mix(AMBLE, 1, share);
  return mix(walk, PACE.run, (push - PUSH.walk) / (1 - PUSH.walk));
}

/** 腳步：加速、減速、轉身都要時間，走起來才像人。沒有畫面，可以直接測試 */
export class Stride {
  speed = 0;
  heading = Math.PI;
  gait: Gait = 'walk';

  /** 走一格，回傳要移動多少；wish 是 null 就慢慢停下來 */
  step(wish: Wish | null, crouched: boolean, dt: number): { x: number; z: number } {
    const goal = wish === null ? 0 : wish.speed * this.turn(wish.heading, dt);
    const rate = goal > this.speed ? GAIN.start : GAIN.stop;
    this.speed += clamp(goal - this.speed, -rate * dt, rate * dt);
    this.gait = crouched ? 'sneak' : this.pick();
    return {
      x: Math.sin(this.heading) * this.speed * dt,
      z: Math.cos(this.heading) * this.speed * dt,
    };
  }

  halt(): void {
    this.speed = 0;
  }

  /** 撞到東西，速度掉到真的走得動的那麼快 */
  bump(real: number): void {
    if (real < this.speed * 0.5) this.speed = Math.max(real, PACE.sneak * 0.5);
  }

  /** 往想去的方向轉；回傳這時候可以用多少速度 */
  private turn(heading: number, dt: number): number {
    const left = turnBetween(this.heading, heading);
    const most = mix(TURN.still, TURN.running, this.speed / PACE.run);
    const rate = Math.min(most, Math.abs(left) * SETTLE);
    this.heading += clamp(left, -rate * dt, rate * dt);
    const off = (Math.abs(left) - PIVOT.free) / (PIVOT.full - PIVOT.free);
    return mix(1, SHUFFLE, off);
  }

  private pick(): Gait {
    const { gait, speed } = this;
    if (speed > (gait === 'sprint' ? SPRINT.down : SPRINT.up)) return 'sprint';
    const jogging = gait === 'run' || gait === 'sprint';
    return speed > (jogging ? JOG.down : JOG.up) ? 'run' : 'walk';
  }
}
