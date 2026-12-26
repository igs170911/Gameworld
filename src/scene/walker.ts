import { EYE } from './view';

/** 站起來的眼睛高度；坐沙發矮一點。地板在 -7.2 */
const STANDING = 11;
const ON_SOFA = 4.6;
/** 站起來會往後退到椅子後面 */
const BEHIND_CHAIR = 13.5;
const SPEED = 11;
const BODY = 1.6;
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

/** 玩家的身體：坐著、站著走、坐沙發 */
export class Walker {
  at: Spot = { x: EYE[0], z: EYE[2] };
  height: number = EYE[1];
  private goal: Spot | null = null;

  sit(): void {
    this.at = { x: EYE[0], z: EYE[2] };
    this.height = EYE[1];
    this.goal = null;
  }

  stand(): void {
    this.at = keepClear({ x: EYE[0], z: BEHIND_CHAIR });
    this.height = STANDING;
  }

  restOnSofa(): void {
    this.at = { x: SOFA.x + 0.4, z: SOFA.z };
    this.height = ON_SOFA;
    this.goal = null;
  }

  /** 點地板：自己走過去 */
  walkTo(spot: Spot): void {
    this.goal = keepClear(spot);
  }

  /** ahead 往前、aside 往右，-1 到 1；yaw 是面向的角度，往左轉為正 */
  step(ahead: number, aside: number, yaw: number, dt: number): void {
    const pushing = Math.hypot(ahead, aside);
    if (pushing > 0.05) {
      this.goal = null;
      const pace = (SPEED * dt) / Math.max(1, pushing);
      this.move(
        (Math.cos(yaw) * aside - Math.sin(yaw) * ahead) * pace,
        (-Math.sin(yaw) * aside - Math.cos(yaw) * ahead) * pace,
      );
    } else if (this.goal) this.approach(this.goal, dt);
  }

  private approach(goal: Spot, dt: number): void {
    const [dx, dz] = [goal.x - this.at.x, goal.z - this.at.z];
    const left = Math.hypot(dx, dz);
    const pace = Math.min(left, SPEED * dt);
    if (left > 0.05) this.move((dx / left) * pace, (dz / left) * pace);
    const after = Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
    // 被東西擋住、走不近了就停
    if (after < 0.05 || after > left - pace * 0.1) this.goal = null;
  }

  private move(dx: number, dz: number): void {
    this.height = STANDING;
    this.at = keepClear({ x: this.at.x + dx, z: this.at.z + dz });
  }
}
