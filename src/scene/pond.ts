import type { Spot } from './terrain';
import { here } from './terrain';

/** 一口水塘：圓角的長方形，岸邊斜下去。高度都是跟地板比 */
export interface Pond extends Spot {
  readonly halfX: number;
  readonly halfZ: number;
  /** 圓角的半徑 */
  readonly round: number;
  readonly turn: number;
  /** 水面多高（負的，比地板低） */
  readonly water: number;
  readonly deep: number;
  /** 岸邊斜坡多寬 */
  readonly run: number;
}

/** 岸邊有一小圈是平的 */
const KERB = 1.5;
/** 鏡頭離水面、離岸邊至少多高 */
const CLEAR = 3;

/** 離岸邊多遠；正的是在塘裡面 */
export function inside({ x, z, turn, halfX, halfZ, round }: Pond, spot: Spot): number {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dz] = [spot.x - x, spot.z - z];
  const over = [
    Math.abs(dx * cos + dz * sin) - halfX + round,
    Math.abs(dz * cos - dx * sin) - halfZ + round,
  ] as const;
  const corner = Math.hypot(Math.max(0, over[0]), Math.max(0, over[1]));
  return round - corner - Math.min(0, Math.max(...over));
}

/** 這裡的地面比地板低多少（0 或負的） */
export function bedAt(spot: Spot): number {
  const { pond } = here();
  if (!pond) return 0;
  const in_ = inside(pond, spot) - KERB;
  return in_ <= 0 ? 0 : -Math.min(pond.deep, (in_ * pond.deep) / (pond.run - KERB));
}

/** 這裡的水多深；岸上是 0 */
export function depthAt(spot: Spot): number {
  const { pond } = here();
  return pond ? Math.max(0, pond.water - bedAt(spot)) : 0;
}

/** 漂在水上的東西多高；draught 是有多少在水面下。水不夠深就踩在底下 */
export function floatAt(spot: Spot, draught: number): number {
  const { pond } = here();
  const bed = bedAt(spot);
  return pond && depthAt(spot) > 0 ? Math.max(bed, pond.water - draught) : bed;
}

/** 鏡頭不能低於這裡，才不會跑到水裡、岸裡 */
export function lookout(spot: Spot): number {
  const { pond, room } = here();
  if (!pond || inside(pond, spot) < -40) return -Infinity;
  return room.floor + Math.max(bedAt(spot), depthAt(spot) > 0 ? pond.water : -Infinity) + CLEAR;
}
