import type { Pond } from '../pond';
import { oblong } from '../pond';
import type { Block, Spot, Terrain } from '../terrain';
import plan from './assets/ground.json';

/** 跟客廳的地板一樣高，走路和丟東西都不用另外算 */
export const FLOOR = -7.2;

interface Solid extends Block {
  readonly turn: number;
  readonly top: number;
  readonly flimsy: boolean;
}

/** 房子、圍牆、樹籬：[x, z, 半長, 半寬, 轉多少, 多高，是不是樹叢]，由 render/street/ 的腳本產生 */
export const SOLIDS: readonly Solid[] = plan.walls.map(
  ([x = 0, z = 0, halfX = 0, halfZ = 0, turn = 0, high = 0, leafy = 0]) => {
    return { x, z, halfX, halfZ, turn, top: FLOOR + high, flimsy: leafy === 1 };
  },
);

/** 路中線，一點一點排過去 */
export const CENTRE: readonly Spot[] = plan.line.map(([x = 0, z = 0]) => ({ x, z }));
/** 第一點沿路是幾公尺；0 是家門口 */
export const FIRST = plan.first;

const [doorX = 0, doorZ = 0] = plan.door;
/** 走出門站的位置，面向路的前方 */
export const OUTLOOK = { x: doorX, z: doorZ, heading: 2.35 } as const;

const [pondX = 0, pondZ = 0, halfX = 0, halfZ = 0, round = 0, turn = 0, ...depths] = plan.pond;
const [WATER = 0, deep = 0, run = 0] = depths;
/** 每一口塘的水面都一樣高 */
export const WATER_LEVEL = WATER;
/** 水塘多深、岸邊多斜，全鎮都一樣 */
export const BASIN = { water: WATER, deep, run } as const;
/** 巷子走到底的埤塘 */
const OBLONG = { x: pondX, z: pondZ, halfX, halfZ, round, turn };
export const POND: Pond = oblong(OBLONG, BASIN);

/** 這口塘的水面：比水線大一點，邊緣藏在岸裡 */
export const POND_SHORE: readonly Spot[] = (
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const
).map(([a, b]) => {
  const [along, across] = [a * (halfX - 3), b * (halfZ - 3)];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return { x: pondX + along * cos - across * sin, z: pondZ + along * sin + across * cos };
});

const [middleX = 0, middleZ = 0, radius = 0] = plan.edge;

/** 街上哪裡能走、哪裡會撞到 */
export const STREET_GROUND: Terrain = {
  room: {
    left: middleX - radius,
    right: middleX + radius,
    back: middleZ - radius,
    front: middleZ + radius,
    floor: FLOOR,
    ceiling: 400,
  },
  edge: { x: middleX, z: middleZ, radius },
  rounds: plan.rounds.map(([x = 0, z = 0, size = 0]) => ({ x, z, radius: size })),
  blocks: SOLIDS,
  shelves: [],
  ponds: [POND],
  table: { x: 0, z: 0, radius: 0, top: FLOOR, under: FLOOR },
  circle: { x: 0, z: 0, radius: 0 },
  corners: [OUTLOOK],
  rest: OUTLOOK,
};
