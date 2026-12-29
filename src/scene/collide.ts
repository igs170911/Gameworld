import { bedAt } from './pond';
import type { Block, Spot } from './terrain';
import { facing, here, within } from './terrain';

/** 人的半徑 */
const BODY = 1.6;
/** 腳抬這麼高以內，直接踩上去 */
const STEP = 1.5;
/** 頂端比地板高這麼多才算東西；田埂只是擋著不給過 */
const REAL = 0.5;
/** 腳跨出邊緣多少還站得住 */
const TOES = 0.6;
/** 兩個人站多近 */
const APART = 3.4;
/** 往後倒的時候，頭會落在多後面 */
const LYING = 9;

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

function pushFrom(block: Block, spot: Spot, body: number): Spot {
  const [along, across] = within(block, spot);
  const overX = block.halfX + body - Math.abs(along);
  const overZ = block.halfZ + body - Math.abs(across);
  if (overX <= 0 || overZ <= 0) return spot;
  const [a, b] =
    overX < overZ ? [overX * (along < 0 ? -1 : 1), 0] : [0, overZ * (across < 0 ? -1 : 1)];
  const [cos, sin] = facing(block);
  return { x: spot.x + a * cos - b * sin, z: spot.z + a * sin + b * cos };
}

/** 頂端可以站人嗎 */
export function standable({ top, flimsy }: Block): boolean {
  return top !== undefined && top > here().room.floor + REAL && !flimsy;
}

/** 腳踩得到的最高的地方：地板、牆頭或車頂。foot 是現在腳的高度 */
export function footing(spot: Spot, foot: number): number {
  return here().blocks.reduce(
    (high, block) => {
      const { top = 0, halfX, halfZ } = block;
      if (top <= high || top > foot + STEP || !standable(block)) return high;
      const [along, across] = within(block, spot);
      return Math.abs(along) < halfX + TOES && Math.abs(across) < halfZ + TOES ? top : high;
    },
    here().room.floor + bedAt(spot),
  );
}

interface Body {
  /** 半徑，車子比人大 */
  readonly body?: number;
  /** 腳多高：比腳低的東西擋不到 */
  readonly foot?: number;
}

/** 把位置推到不會穿牆、穿桌子的地方 */
export function keepClear(spot: Spot, { body = BODY, foot = here().room.floor }: Body = {}): Spot {
  const { rounds, blocks, room } = here();
  let { x, z } = blocks.reduce((at, block) => {
    const under = standable(block) && (block.top ?? 0) <= foot + STEP;
    return under ? at : pushFrom(block, at, body);
  }, spot);
  for (const round of rounds) {
    const distance = Math.hypot(x - round.x, z - round.z);
    const push = round.radius + body - distance;
    if (push <= 0) continue;
    const [ux, uz] = distance > 0 ? [(x - round.x) / distance, (z - round.z) / distance] : [0, 1];
    x += ux * push;
    z += uz * push;
  }
  return inTown({
    x: clamp(x, room.left + body, room.right - body),
    z: clamp(z, room.back + body, room.front - body),
  });
}

/** 地圖有圓的邊界的話，不能走出去 */
function inTown(spot: Spot): Spot {
  const { edge } = here();
  if (!edge) return spot;
  const [dx, dz] = [spot.x - edge.x, spot.z - edge.z];
  const share = edge.radius / Math.max(edge.radius, Math.hypot(dx, dz));
  return { x: edge.x + dx * share, z: edge.z + dz * share };
}

/** 往後躺下去，頭會撞牆、撞櫃子的話，人要往前挪到哪 */
export function roomToFall({ x, z }: Spot, heading: number): Spot {
  const head = { x: x - Math.sin(heading) * LYING, z: z - Math.cos(heading) * LYING };
  const clear = keepClear(head);
  // 挪過去的地方也不能卡在牆裡
  return keepClear({ x: x + clear.x - head.x, z: z + clear.z - head.z });
}

/** 往目標滑過去；dt 秒走剩下的一部分 */
export function glide(at: Spot, goal: Spot, dt: number): Spot {
  const ease = 1 - Math.exp(-dt * 4);
  return { x: at.x + (goal.x - at.x) * ease, z: at.z + (goal.z - at.z) * ease };
}

/** 不要跟對方疊在一起 */
export function apartFrom(foe: Spot, spot: Spot): Spot {
  const [dx, dz] = [spot.x - foe.x, spot.z - foe.z];
  const gap = Math.hypot(dx, dz);
  if (gap >= APART || gap === 0) return spot;
  return { x: foe.x + (dx / gap) * APART, z: foe.z + (dz / gap) * APART };
}
