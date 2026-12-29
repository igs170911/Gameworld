import type { Gait, Posture } from './people/performer';
import { Breath } from './breath';
import { Fall } from './fall';
import { planStunt } from './parkour';
import { headingFor } from './route';
import { Routine } from './routine';
import { PACE } from './people/performer';
import { keepClear } from './collide';
import type { Spot } from './terrain';
import { here } from './terrain';
import type { Wish } from './stride';
import { speedFor, Stride } from './stride';
import { Sidle } from './sidle';
import { Swim } from './swim';
import { EYE, HEAD } from './view';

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
  /** 身體多高；站到牆上，頭的高度要再加上去 */
  private tall: number = EYE[1];
  crouched = false;
  /** 現在每秒移動多少 */
  speed = 0;
  /** 身體面向哪裡，0 是背對牌桌那面牆的反方向（+z） */
  private readonly stride = new Stride();
  /** 橫著走、貼著牆走 */
  readonly sidle = new Sidle(this.stride);
  /** 站在高處、掉下去 */
  readonly fall = new Fall();
  /** 翻牆、爬上去 */
  readonly routine = new Routine();
  readonly breath = new Breath();
  readonly swim = new Swim();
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

  get head(): number {
    return this.tall + this.fall.lift;
  }

  set head(head: number) {
    this.tall = head;
  }

  get lift(): number {
    return this.fall.lift;
  }

  get back(): boolean {
    return this.sidle.back;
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
    this.fall.reset();
    this.routine.stop();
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

  /** 面前有東西可以翻過去或爬上去 */
  get obstacle(): 'vault' | 'climb' | null {
    if (this.busy) return null;
    const plan = planStunt({ ...this.at, lift: this.lift }, this.heading, this.speed);
    if (!plan) return null;
    return plan.legs[0].stunt === 'vault' ? 'vault' : 'climb';
  }

  /** 翻過去、爬上去；面前沒東西就回 false */
  scramble(): boolean {
    const place = { ...this.at, lift: this.lift };
    const plan = this.busy ? null : planStunt(place, this.heading, this.speed);
    if (!plan) return false;
    this.goal = null;
    this.heading = plan.heading;
    this.routine.start(plan.legs);
    return true;
  }

  /** 騎著車、正在翻牆或在半空中 */
  private get busy(): boolean {
    return this.mount !== null || this.routine.active || this.fall.airtime > 0;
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
    if (this.routine.active) {
      this.perform(dt);
      return;
    }
    const { x, z } = this.at;
    if (this.dashing > 0) this.tumble(dt);
    else this.move(this.sidle.step(this.wish(ahead, aside, yaw), this, dt));
    this.speed = Math.hypot(this.at.x - x, this.at.z - z) / dt;
    this.stride.bump(this.speed);
    this.fall.update(this.at, dt, this.swim.update(this.at, dt));
    this.breath.update(this.gait === 'sprint', dt);
    if (this.goal) this.arrive(this.goal, dt);
  }

  private stop(): void {
    this.speed = 0;
    this.goal = null;
    this.stride.halt();
  }

  /** 想往哪裡走：聽搖桿的；沒推就走去點的地方 */
  private wish(ahead: number, aside: number, yaw: number): Wish | null {
    const { sprinting } = this.breath;
    const speed = speedFor(Math.hypot(ahead, aside), this.crouched, sprinting);
    if (speed > 0) {
      this.goal = null;
      const heading = yaw + Math.PI - Math.atan2(aside, ahead);
      return { heading, speed: this.swim.slow(speed) };
    }
    const { goal, at } = this;
    if (!goal) return null;
    const [ux, uz] = headingFor(at, goal);
    const pace = this.crouched ? PACE.sneak : PACE.walk;
    const slow = Math.max(ARRIVE.least, apart(at, goal) * ARRIVE.ease);
    return { heading: Math.atan2(ux, uz), speed: this.swim.slow(Math.min(pace, slow)) };
  }

  /** 照排好的路線翻過去；速度留著，落地接著跑 */
  private perform(dt: number): void {
    const place = this.routine.update(dt);
    if (!place) return;
    this.at = { x: place.x, z: place.z };
    this.fall.reset(place.lift);
    if (!this.routine.active) this.move({ x: 0, z: 0 });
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
    const foot = here().room.floor + this.lift;
    this.at = keepClear({ x: this.at.x + x, z: this.at.z + z }, { foot });
  }

  private ride(mount: Mount, { ahead, aside, dt }: Push): void {
    mount.drive(ahead, aside, dt);
    this.fall.reset();
    this.at = mount.at;
    this.heading = mount.heading;
    this.head = mount.head;
    this.stop();
  }
}
