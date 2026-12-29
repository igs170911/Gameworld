import type { Block, Spot } from './terrain';
import { facing, here, within } from './terrain';

/** 靠牆站的位置，背對著牆 */
export interface Perch extends Spot {
  readonly heading: number;
}

/** 牆要在多近、至少多高，背才靠得到；離牆角多遠才算靠著 */
const WALL = { near: 9, high: 9, corner: 1.2 } as const;
/** 身體中心離牆面多遠 */
const BACK = 1.6;
/** 天花板這麼低就是在屋子裡，四面都是牆 */
const INDOORS = 60;

interface Face {
  readonly gap: number;
  readonly perch: Perch;
}

/** 方塊離你最近的那一面；站在牆角外面、站在裡面都不算 */
function faceOf(block: Block, spot: Spot): Face | null {
  const at = within(block, spot);
  const half = [block.halfX, block.halfZ] as const;
  const out = [Math.abs(at[0]) - half[0], Math.abs(at[1]) - half[1]] as const;
  const axis = out[0] > out[1] ? 0 : 1;
  const beside = axis === 0 ? 1 : 0;
  if (out[axis] < 0 || out[beside] > -WALL.corner) return null;
  const [cos, sin] = facing(block);
  const side = at[axis] < 0 ? -1 : 1;
  const [nx, nz] = axis === 0 ? [cos * side, sin * side] : [-sin * side, cos * side];
  const back = BACK - out[axis];
  const heading = Math.atan2(nx, nz);
  return { gap: out[axis], perch: { x: spot.x + nx * back, z: spot.z + nz * back, heading } };
}

/** 屋子的四面牆，當成方塊來算 */
function shell(): Block[] {
  const { left, right, back, front, ceiling } = here().room;
  if (ceiling > INDOORS) return [];
  const [x, z] = [(left + right) / 2, (back + front) / 2];
  const [halfX, halfZ] = [(right - left) / 2, (front - back) / 2];
  return [
    { x: left - 1, z, halfX: 1, halfZ },
    { x: right + 1, z, halfX: 1, halfZ },
    { x, z: back - 1, halfX, halfZ: 1 },
    { x, z: front + 1, halfX, halfZ: 1 },
  ];
}

/** 附近有沒有牆、車子可以靠；沒有就是 null */
export function wallNear(spot: Spot): Perch | null {
  const { blocks, room } = here();
  const tall = blocks.filter(({ top, flimsy }) => !flimsy && (top ?? 0) > room.floor + WALL.high);
  const faces = [...tall, ...shell()]
    .map((block) => faceOf(block, spot))
    .filter((face) => face !== null && face.gap < WALL.near);
  return (
    faces.reduce<Face | null>((best, face) => {
      return face && (!best || face.gap < best.gap) ? face : best;
    }, null)?.perch ?? null
  );
}
