import type { Spot } from '../../terrain';
import { spotsOf } from './survey';

/** 路人出現在離你多遠的地方：看不清楚，但走過來不用太久 */
const RING = { near: 800, far: 1500 } as const;
/** 路線上每隔多遠一個點、一條最多幾個點 */
const STEP = 50;
const MOST = 40;
/** 離路邊多遠走 */
const CURB = 5;

interface Way {
  readonly half: number;
  readonly spots: readonly Spot[];
}

/** 沿著一條路的右邊或左邊，每隔幾公尺一個點 */
export function sidewalk({ half, spots }: Way, side: 1 | -1): Spot[] {
  const aside = (half - CURB) * side;
  return spots.slice(1).flatMap((end, i) => {
    const start = spots[i] ?? end;
    const [dx, dz] = [end.x - start.x, end.z - start.z];
    const length = Math.hypot(dx, dz) || 1;
    const count = Math.max(1, Math.round(length / STEP));
    return Array.from({ length: count }, (_, step) => ({
      x: start.x + (dx * step) / count - (dz / length) * aside,
      z: start.z + (dz * step) / count + (dx / length) * aside,
    }));
  });
}

const inRing = (spot: Spot, at: Spot): boolean => {
  const away = Math.hypot(spot.x - at.x, spot.z - at.z);
  return away > RING.near && away < RING.far;
};

/** 鎮上所有走得到的路：你走到哪，附近就有人在散步 */
export class Ways {
  private readonly ways: readonly Way[];

  /** 每條路第一個數字是半寬，後面兩個兩個是一點 */
  constructor(
    paths: readonly (readonly number[])[],
    private readonly random: () => number,
  ) {
    this.ways = paths.map(([half = 0, ...rest]) => ({ half, spots: spotsOf(rest) }));
  }

  /** 挑一條你附近的路；第一點就是出現的地方。附近沒有路就是 null */
  near(at: Spot): readonly Spot[] | null {
    const routes = this.ways
      .map((way) => sidewalk(way, this.random() < 0.5 ? 1 : -1))
      .filter((route) => route.length > 2 && route.some((spot) => inRing(spot, at)));
    const route = routes[Math.floor(this.random() * routes.length)];
    if (!route) return null;
    const first = route.findIndex((spot) => inRing(spot, at));
    const toward = route.slice(first, first + MOST);
    // 從路的盡頭出現的話，就往回走
    return toward.length > 2
      ? toward
      : route
          .slice(0, first + 1)
          .reverse()
          .slice(0, MOST);
  }
}
