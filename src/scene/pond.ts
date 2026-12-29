import type { Spot } from './terrain';
import { here } from './terrain';

/** 一口水塘，岸邊斜下去。高度都是跟地板比 */
export interface Pond extends Spot {
  /** 從中心算，最遠的岸邊多遠 */
  readonly reach: number;
  /** 水面多高（負的，比地板低） */
  readonly water: number;
  readonly deep: number;
  /** 岸邊斜坡多寬 */
  readonly run: number;
  /** 離岸邊多遠；正的是在塘裡面 */
  within(spot: Spot): number;
}

type Depths = Pick<Pond, 'water' | 'deep' | 'run'>;

/** 圓角的長方形：圓角的半徑是 round */
interface Oblong extends Spot {
  readonly halfX: number;
  readonly halfZ: number;
  readonly round: number;
  readonly turn: number;
}

/** 岸邊有一小圈是平的 */
const KERB = 1.5;
/** 鏡頭離水面、離岸邊至少多高 */
const CLEAR = 3;
/** 岸邊多遠以內，鏡頭就要小心 */
const SHORE = 40;

/** 手工蓋的那口：圓角的長方形 */
export function oblong(shape: Oblong, depths: Depths): Pond {
  const { x, z, turn, halfX, halfZ, round } = shape;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return {
    ...{ x, z, ...depths },
    reach: Math.hypot(halfX, halfZ),
    within: (spot) => {
      const [dx, dz] = [spot.x - x, spot.z - z];
      const over = [
        Math.abs(dx * cos + dz * sin) - halfX + round,
        Math.abs(dz * cos - dx * sin) - halfZ + round,
      ] as const;
      const corner = Math.hypot(Math.max(0, over[0]), Math.max(0, over[1]));
      return round - corner - Math.min(0, Math.max(...over));
    },
  };
}

/** 照真的岸線：一點一點繞一圈 */
export function ringed(shore: readonly Spot[], depths: Depths): Pond {
  const middle = (axis: 'x' | 'z'): number => {
    const all = shore.map((spot) => spot[axis]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  const [x, z] = [middle('x'), middle('z')];
  return {
    ...{ x, z, ...depths },
    reach: Math.max(...shore.map((spot) => Math.hypot(spot.x - x, spot.z - z))),
    within: (spot) => {
      let [nearest, inside] = [Infinity, false];
      let last = shore.at(-1) ?? spot;
      for (const next of shore) {
        const [dx, dz] = [next.x - last.x, next.z - last.z];
        const [ox, oz] = [spot.x - last.x, spot.z - last.z];
        const share = Math.min(1, Math.max(0, (ox * dx + oz * dz) / (dx * dx + dz * dz || 1)));
        nearest = Math.min(nearest, Math.hypot(ox - dx * share, oz - dz * share));
        if (last.z > spot.z !== next.z > spot.z && ox < (dx * oz) / dz) inside = !inside;
        last = next;
      }
      return inside ? nearest : -nearest;
    },
  };
}

/** 這裡在哪一口塘的岸邊或水裡 */
export function pondAt(spot: Spot): Pond | null {
  const near = ({ x, z, reach }: Pond): boolean =>
    Math.hypot(spot.x - x, spot.z - z) < reach + SHORE;
  return here().ponds?.find((pond) => near(pond) && pond.within(spot) > -SHORE) ?? null;
}

/** 這裡的地面比地板低多少（0 或負的） */
export function bedAt(spot: Spot): number {
  const pond = pondAt(spot);
  if (!pond) return 0;
  const in_ = pond.within(spot) - KERB;
  return in_ <= 0 ? 0 : -Math.min(pond.deep, (in_ * pond.deep) / (pond.run - KERB));
}

/** 這裡的水多深；岸上是 0 */
export function depthAt(spot: Spot): number {
  const pond = pondAt(spot);
  return pond ? Math.max(0, pond.water - bedAt(spot)) : 0;
}

/** 漂在水上的東西多高；draught 是有多少在水面下。水不夠深就踩在底下 */
export function floatAt(spot: Spot, draught: number): number {
  const pond = pondAt(spot);
  const bed = bedAt(spot);
  return pond && depthAt(spot) > 0 ? Math.max(bed, pond.water - draught) : bed;
}

/** 鏡頭不能低於這裡，才不會跑到水裡、岸裡 */
export function lookout(spot: Spot): number {
  const pond = pondAt(spot);
  if (!pond) return -Infinity;
  const top = Math.max(bedAt(spot), depthAt(spot) > 0 ? pond.water : -Infinity);
  return here().room.floor + top + CLEAR;
}
