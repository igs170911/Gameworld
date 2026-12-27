import type { Gait, Posture } from './people/performer';
import { headingFor } from './route';
import { PACE } from './people/performer';
import { keepClear } from './collide';
import type { Spot } from './terrain';
import { here } from './terrain';
import { EYE } from './view';

/** 頭的高度，鏡頭繞著這裡轉。地板在 -7.2 */
const HEAD: Record<Posture, number> = {
  stand: 8.9,
  guard: 8.9,
  crouch: 5,
  rest: 5.4,
  cower: 5,
  down: 3,
  table: 5.4,
};
/** 翻滾、衝刺每秒多快 */
const DASH = 19;
/** 站起來會往後退到椅子後面 */
const BEHIND_CHAIR = 13.5;
/** 搖桿推超過這個就用跑的 */
const JOG = 0.8;

const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** 玩家的身體：坐著、站著走、坐沙發 */
export class Walker {
  at: Spot = { x: EYE[0], z: EYE[2] };
  head: number = EYE[1];
  gait: Gait = 'walk';
  crouched = false;
  /** 現在每秒移動多少 */
  speed = 0;
  /** 身體面向哪裡，0 是背對牌桌那面牆的反方向（+z） */
  heading = Math.PI;
  private goal: Spot | null = null;
  private dashing = 0;

  sit(): void {
    this.at = { x: EYE[0], z: EYE[2] };
    this.head = EYE[1];
    this.goal = null;
  }

  stand(): void {
    this.at = keepClear({ x: EYE[0], z: BEHIND_CHAIR });
    this.head = HEAD.stand;
    this.heading = Math.PI;
  }

  /** 直接站到某個地方 */
  place(spot: Spot, heading: number): void {
    this.at = keepClear(spot);
    this.heading = heading;
    this.speed = 0;
    this.goal = null;
    this.dashing = 0;
  }

  /** 站、蹲，頭的高度跟著變 */
  pose(posture: Posture): void {
    this.head = HEAD[posture];
  }

  /** 往面對的方向衝一段，翻滾時用 */
  dash(seconds: number): void {
    this.dashing = seconds;
    this.goal = null;
  }

  /** 轉身面對某個點 */
  turnTo({ x, z }: Spot): void {
    this.heading = Math.atan2(x - this.at.x, z - this.at.z);
  }

  get arrived(): boolean {
    return this.goal === null;
  }

  restOnSofa(): void {
    const { x, z, heading } = here().rest;
    this.at = { x, z };
    this.head = HEAD.rest;
    this.heading = heading;
    this.speed = 0;
    this.goal = null;
  }

  /** 點地板：自己走過去 */
  walkTo(spot: Spot): void {
    this.goal = keepClear(spot);
  }

  /** ahead 往前、aside 往右，-1 到 1；yaw 是面向的角度，往左轉為正 */
  step(ahead: number, aside: number, yaw: number, dt: number): void {
    const pushing = Math.hypot(ahead, aside);
    const { x, z } = this.at;
    const upright = pushing > JOG ? 'run' : 'walk';
    this.gait = this.crouched ? 'sneak' : upright;
    if (this.dashing > 0) {
      this.dashing -= dt;
      this.move(Math.sin(this.heading) * DASH * dt, Math.cos(this.heading) * DASH * dt);
    } else if (pushing > 0.05) {
      this.goal = null;
      const pace = (PACE[this.gait] * dt) / pushing;
      this.move(
        (Math.cos(yaw) * aside - Math.sin(yaw) * ahead) * pace,
        (-Math.sin(yaw) * aside - Math.cos(yaw) * ahead) * pace,
      );
    } else if (this.goal) this.approach(this.goal, dt);
    this.speed = dt > 0 ? Math.hypot(this.at.x - x, this.at.z - z) / dt : 0;
  }

  private approach(goal: Spot, dt: number): void {
    const { at } = this;
    const left = apart(at, goal);
    const pace = Math.min(left, PACE[this.gait] * dt);
    if (pace === 0) return;
    const [ux, uz] = headingFor(at, goal);
    this.move(ux * pace, uz * pace);
    // 走到了，或被東西擋住、幾乎沒動，就停
    if (apart(this.at, goal) < 0.05 || apart(this.at, at) < pace * 0.15) this.goal = null;
  }

  private move(dx: number, dz: number): void {
    this.heading = Math.atan2(dx, dz);
    this.at = keepClear({ x: this.at.x + dx, z: this.at.z + dz });
  }
}
