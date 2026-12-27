import type { Block, Spot } from './terrain';
import { here } from './terrain';

/** 人的半徑 */
const BODY = 1.6;
/** 往後倒的時候，頭會落在多後面 */
const LYING = 9;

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
  const { rounds, blocks, room } = here();
  let { x, z } = blocks.reduce((at, block) => pushFrom(block, at), spot);
  for (const round of rounds) {
    const distance = Math.hypot(x - round.x, z - round.z);
    const push = round.radius + BODY - distance;
    if (push <= 0) continue;
    const [ux, uz] = distance > 0 ? [(x - round.x) / distance, (z - round.z) / distance] : [0, 1];
    x += ux * push;
    z += uz * push;
  }
  return {
    x: clamp(x, room.left + BODY, room.right - BODY),
    z: clamp(z, room.back + BODY, room.front - BODY),
  };
}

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
