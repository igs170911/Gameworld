import type { Spot3 } from './cast';
import { here } from './terrain';

/** 鏡頭離牆、地板、天花板至少多遠 */
const GAP = 0.6;
const AXES = ['x', 'y', 'z'] as const;

/** 從 from 往 toward 的方向，最遠能退多少才不會穿牆 */
export function roomBehind(from: Spot3, toward: Spot3, want: number): number {
  const { left, right, back, front, floor, ceiling } = here().room;
  const low = [left, floor, back];
  const high = [right, ceiling, front];
  return AXES.reduce((limit, axis, i) => {
    const step = toward[axis];
    if (step === 0) return limit;
    const wall = step > 0 ? (high[i] ?? 0) - GAP : (low[i] ?? 0) + GAP;
    return Math.max(0, Math.min(limit, (wall - from[axis]) / step));
  }, want);
}
