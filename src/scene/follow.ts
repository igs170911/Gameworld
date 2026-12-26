import type { Spot3 } from './cast';

/** 鏡頭可以待的範圍：牆、地板、天花板裡面一點 */
const INSIDE = { low: [-16.9, -6.4, -16.9], high: [16.9, 17.6, 21.4] } as const;
const AXES = ['x', 'y', 'z'] as const;

/** 從 from 往 toward 的方向，最遠能退多少才不會穿牆 */
export function roomBehind(from: Spot3, toward: Spot3, want: number): number {
  return AXES.reduce((limit, axis, i) => {
    const step = toward[axis];
    if (step === 0) return limit;
    const wall = (step > 0 ? INSIDE.high : INSIDE.low)[i] ?? 0;
    return Math.max(0, Math.min(limit, (wall - from[axis]) / step));
  }, want);
}
