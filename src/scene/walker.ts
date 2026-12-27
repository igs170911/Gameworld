import type { Gait, Posture } from './player/performer';
import { headingFor } from './route';
import { PACE } from './player/performer';
import { EYE } from './view';

/** 頭的高度，鏡頭繞著這裡轉。地板在 -7.2 */
const HEAD: Record<Posture, number> = {
  stand: 8.9,
  guard: 8.9,
  crouch: 5,
  rest: 5.4,
  cower: 5,
  down: 3,
};
/** 翻滾、衝刺每秒多快 */
const DASH = 19;
/** 站起來會往後退到椅子後面 */
const BEHIND_CHAIR = 13.5;
const BODY = 1.6;
/** 搖桿推超過這個就用跑的 */
const JOG = 0.8;
const ROOM = { left: -17.5, right: 17.5, back: -17.5, front: 22 } as const;

/** 走路會撞到的東西：桌子、自己的椅子、三個人、電視櫃、電扇、盆栽、椅子 [x, z, 半徑] */
const ROUND = [
  [0, 0, 5.4],
  [0, 8, 1.7],
  [6.3, -5, 2.6],
  [0, -8, 2.6],
  [-6.3, -5, 2.6],
  [12.6, -14.2, 4.4],
  [-10.5, -13, 1.6],
  [-14.4, -14.6, 1.6],
  [-15, 8.2, 2],
  [14.2, 17.8, 2.4],
  [14, 11, 2.6],
] as const;
interface Block {
  readonly x: number;
  readonly z: number;
  /** 離中心多遠算撞到 */
  readonly halfX: number;
  readonly halfZ: number;
}
const SOFA: Block = { x: -14.5, z: -1.5, halfX: 2.6, halfZ: 7.5 };
const ALTAR: Block = { x: 14.2, z: -0.5, halfX: 2.5, halfZ: 6.8 };
const SHELF: Block = { x: -8.5, z: 20, halfX: 5, halfZ: 1.9 };

export interface Spot {
  readonly x: number;
  readonly z: number;
}

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

function pushFrom(block: Block, { x, z }: Spot): Spot {
  const [dx, dz] = [x - block.x, z - block.z];
  const overX = block.halfX + BODY - Math.abs(dx);
  const overZ = block.halfZ + BODY - Math.abs(dz);
  if (overX <= 0 || overZ <= 0) return { x, z };
  return overX < overZ
    ? { x: x + overX * (dx < 0 ? -1 : 1), z }
    : { x, z: z + overZ * (dz < 0 ? -1 : 1) };
}

const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** 把位置推到不會穿牆、穿桌子的地方 */
export function keepClear(spot: Spot): Spot {
  let { x, z } = [SOFA, ALTAR, SHELF].reduce((at, block) => pushFrom(block, at), spot);
  for (const [cx, cz, radius] of ROUND) {
    const distance = Math.hypot(x - cx, z - cz);
    const push = radius + BODY - distance;
    if (push <= 0) continue;
    const [ux, uz] = distance > 0 ? [(x - cx) / distance, (z - cz) / distance] : [0, 1];
    x += ux * push;
    z += uz * push;
  }
  return {
    x: clamp(x, ROOM.left + BODY, ROOM.right - BODY),
    z: clamp(z, ROOM.back + BODY, ROOM.front - BODY),
  };
}

/** 往後倒的時候，頭會落在多後面 */
const LYING = 9;

/** 往後躺下去，頭會撞牆、撞櫃子的話，人要往前挪到哪 */
export function roomToFall({ x, z }: Spot, heading: number): Spot {
  const head = { x: x - Math.sin(heading) * LYING, z: z - Math.cos(heading) * LYING };
  const clear = keepClear(head);
  return { x: x + clear.x - head.x, z: z + clear.z - head.z };
}

/** 往目標滑過去；dt 秒走剩下的一部分 */
export function glide(at: Spot, goal: Spot, dt: number): Spot {
  const ease = 1 - Math.exp(-dt * 4);
  return { x: at.x + (goal.x - at.x) * ease, z: at.z + (goal.z - at.z) * ease };
}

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
    this.at = { x: SOFA.x + 0.4, z: SOFA.z };
    this.head = HEAD.rest;
    this.heading = Math.PI / 2;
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
