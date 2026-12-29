import type { Block, Spot, Terrain } from '../terrain';
import type { Pond } from '../pond';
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

const [doorX = 0, doorZ = 0] = plan.door;
/** 走出門站的位置，面向路的前方 */
export const OUTLOOK = { x: doorX, z: doorZ, heading: 2.35 } as const;

function pondOf([x = 0, z = 0, halfX = 0, halfZ = 0, round = 0, ...rest]: number[]): Pond {
  const [turn = 0, water = 0, deep = 0, run = 0] = rest;
  return { x, z, halfX, halfZ, round, turn, water, deep, run };
}
/** 巷子走到底的埤塘 */
export const POND = pondOf(plan.pond);

const xs = CENTRE.map(({ x }) => x);
const zs = CENTRE.map(({ z }) => z);
/** 路兩旁各留多寬 */
const ASIDE = 420;

/** 街上哪裡能走、哪裡會撞到 */
export const STREET_GROUND: Terrain = {
  room: {
    left: Math.min(...xs) - ASIDE,
    right: Math.max(...xs) + ASIDE,
    back: Math.min(...zs) - 60,
    front: Math.max(...zs) + 60,
    floor: FLOOR,
    ceiling: 400,
  },
  rounds: plan.rounds.map(([x = 0, z = 0, radius = 0]) => ({ x, z, radius })),
  blocks: SOLIDS,
  shelves: [],
  pond: POND,
  table: { x: 0, z: 0, radius: 0, top: FLOOR, under: FLOOR },
  circle: { x: 0, z: 0, radius: 0 },
  corners: [OUTLOOK],
  rest: OUTLOOK,
};
