import { keepClear } from './collide';
import type { Spot } from './terrain';

/** 被擋住這麼多，就是撞到東西了 */
const SLAM = 2.5;

export interface Knock {
  readonly goal: Spot;
  /** 中途撞到牆、撞到桌子 */
  readonly slammed: boolean;
}

/** 往這個方向被推出去，會停在哪裡 */
export function knockback(at: Spot, heading: number, far: number): Knock {
  const wish = { x: at.x + Math.sin(heading) * far, z: at.z + Math.cos(heading) * far };
  const goal = keepClear(wish);
  return { goal, slammed: Math.hypot(goal.x - wish.x, goal.z - wish.z) > SLAM };
}

/** 從這裡看過去是哪個方向 */
export const bearing = (from: Spot, to: Spot): number => Math.atan2(to.x - from.x, to.z - from.z);

/** 兩個方向差多少，0 到 π */
export function between(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}
