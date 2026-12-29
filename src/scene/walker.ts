import type { Gait, Posture } from './people/performer';
import { headingFor } from './route';
import { PACE } from './people/performer';
import { keepClear } from './collide';
import type { Spot } from './terrain';
import { here } from './terrain';
import type { Wish } from './stride';
import { speedFor, Stride } from './stride';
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
const DASH = 23;
/** 站起來會往後退到椅子後面 */
const BEHIND_CHAIR = 13.5;
/** 離目的地越近走越慢；最慢多慢、多近就算到了 */
const ARRIVE = { ease: 6, least: 3, near: 0.25 } as const;
/** 被擋住這麼久就不走了 */
const STUCK = 0.35;

interface Push {
  readonly ahead: number;
  readonly aside: number;
  readonly dt: number;
}

const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** 騎著、開著的東西：位置和方向由它決定 */
export interface Mount {
  readonly at: Spot;
  readonly heading: number;
  /** 鏡頭看多高、離多遠 */
  readonly head: number;
  readonly distance: number;
  /** 現在多快，0 到 1 */
  readonly effort: number;
  drive(ahead: number, aside: number, dt: number): void;
}

/** 玩家的身體：坐著、站著走、坐沙發 */
export class Walker {
  at: Spot = { x: EYE[0], z: EYE[2] };
  head: number = EYE[1];
  crouched = false;
  /** 現在每秒移動多少 */
  speed = 0;
  /** 身體面向哪裡，0 是背對牌桌那面牆的反方向（+z） */
  private readonly stride = new Stride();
  /** 正騎著什麼；用走的就沒有 */
  mount: Mount | null = null;
  private goal: Spot | null = null;
  private dashing = 0;
  private stuck = 0;

  get heading(): number {
    return this.stride.heading;
  }

  set heading(heading: number) {
    this.stride.heading = heading;
  }

  get gait(): Gait {
    return this.stride.gait;
  }

  sit(): void {
    this.at = { x: EYE[0], z: EYE[2] };
    this.head = EYE[1];
    this.stop();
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
    this.stop();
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
    this.stop();
  }

  /** 點地板：自己走過去 */
  walkTo(spot: Spot): void {
    this.stuck = 0;
    this.goal = keepClear(spot);
  }

  /** ahead 往前、aside 往右，-1 到 1；yaw 是面向的角度，往左轉為正 */
  step(ahead: number, aside: number, yaw: number, dt: number): void {
    if (this.mount) {
      this.ride(this.mount, { ahead, aside, dt });
      return;
    }
    if (dt <= 0) return;
    const { x, z } = this.at;
    if (this.dashing > 0) this.tumble(dt);
    else this.move(this.stride.step(this.wish(ahead, aside, yaw), this.crouched, dt));
    this.speed = Math.hypot(this.at.x - x, this.at.z - z) / dt;
    this.stride.bump(this.speed);
    if (this.goal) this.arrive(this.goal, dt);
  }

  private stop(): void {
    this.speed = 0;
    this.goal = null;
    this.stride.halt();
  }

  /** 想往哪裡走：聽搖桿的；沒推就走去點的地方 */
  private wish(ahead: number, aside: number, yaw: number): Wish | null {
    const speed = speedFor(Math.hypot(ahead, aside), this.crouched);
    if (speed > 0) {
      this.goal = null;
      return { heading: yaw + Math.PI - Math.atan2(aside, ahead), speed };
    }
    const { goal, at } = this;
    if (!goal) return null;
    const [ux, uz] = headingFor(at, goal);
    const pace = this.crouched ? PACE.sneak : PACE.walk;
    const slow = Math.max(ARRIVE.least, apart(at, goal) * ARRIVE.ease);
    return { heading: Math.atan2(ux, uz), speed: Math.min(pace, slow) };
  }

  /** 走到了，或被東西擋住、幾乎沒動，就停 */
  private arrive(goal: Spot, dt: number): void {
    this.stuck = this.speed < ARRIVE.least * 0.4 ? this.stuck + dt : 0;
    if (apart(this.at, goal) > ARRIVE.near && this.stuck < STUCK) return;
    this.goal = null;
  }

  /** 翻滾：往面對的方向衝 */
  private tumble(dt: number): void {
    this.dashing -= dt;
    const { heading } = this;
    this.move({ x: Math.sin(heading) * DASH * dt, z: Math.cos(heading) * DASH * dt });
  }

  private move({ x, z }: Spot): void {
    this.at = keepClear({ x: this.at.x + x, z: this.at.z + z });
  }

  private ride(mount: Mount, { ahead, aside, dt }: Push): void {
    mount.drive(ahead, aside, dt);
    this.at = mount.at;
    this.heading = mount.heading;
    this.head = mount.head;
    this.stop();
  }
}
