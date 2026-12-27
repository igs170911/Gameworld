import type { Spot3 } from './cast';
import type { Block } from './terrain';
import { facing, here, within } from './terrain';

/** 鏡頭離牆、地板、天花板至少多遠 */
const GAP = 0.6;
const AXES = ['x', 'y', 'z'] as const;

/** 往後退會不會撞進這棟房子；撞得到就回傳多遠 */
function wallAt(block: Block, from: Spot3, toward: Spot3): number {
  if (block.top === undefined || from.y > block.top) return Infinity;
  const [cos, sin] = facing(block);
  const at = within(block, from);
  const step = [toward.x * cos + toward.z * sin, toward.z * cos - toward.x * sin] as const;
  const half = [block.halfX + GAP, block.halfZ + GAP] as const;
  let [enter, leave] = [0, Infinity];
  for (const i of [0, 1] as const) {
    if (step[i] === 0 && Math.abs(at[i]) > half[i]) return Infinity;
    if (step[i] === 0) continue;
    const near = (-half[i] * Math.sign(step[i]) - at[i]) / step[i];
    enter = Math.max(enter, near);
    leave = Math.min(leave, near + (2 * half[i]) / Math.abs(step[i]));
  }
  const over = from.y + toward.y * enter > block.top;
  return enter >= leave || enter === 0 || over ? Infinity : enter;
}

/** 從 from 往 toward 的方向，最遠能退多少才不會穿牆 */
export function roomBehind(from: Spot3, toward: Spot3, want: number): number {
  const { left, right, back, front, floor, ceiling } = here().room;
  const low = [left, floor, back];
  const high = [right, ceiling, front];
  const free = here().blocks.reduce((limit, block) => {
    return Math.min(limit, wallAt(block, from, toward));
  }, want);
  return AXES.reduce((limit, axis, i) => {
    const step = toward[axis];
    if (step === 0) return limit;
    const wall = step > 0 ? (high[i] ?? 0) - GAP : (low[i] ?? 0) + GAP;
    return Math.max(0, Math.min(limit, (wall - from[axis]) / step));
  }, free);
}
