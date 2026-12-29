import { bedAt } from '../pond';
import type { Block, Shelf } from '../terrain';
import { facing, here, within as measure } from '../terrain';

/** 平面座標，y 往上 */
interface Point {
  x: number;
  y: number;
  z: number;
}
/** 離牆多近就算碰到 */
const SKIN = 0.2;
const LIP = 0.5;

const within = ({ low, high }: Shelf, { x, z }: Point): boolean =>
  x > low[0] && x < high[0] && z > low[1] && z < high[1];

/** 這個位置的正下方，最高的面在哪 */
export function groundAt(at: Point, bottom: number): number {
  const { table, shelves, room } = here();
  const onTable = Math.hypot(at.x - table.x, at.z - table.z) < table.radius;
  if (onTable && bottom > table.under) return table.top;
  const block = shelves.find((b) => within(b, at) && bottom > b.top - LIP);
  if (block) return block.top;
  return under(at, (top) => bottom > top - LIP)?.top ?? room.floor + bedAt(at);
}

/** 撞到牆或櫃子側面：推出去、速度反彈。直接改 at 和 speed */
export function bounceOff(at: Point, speed: Point, bottom: number, bounce: number): boolean {
  const hitX = keepIn(at, speed, 'x', bounce);
  const hitZ = keepIn(at, speed, 'z', bounce);
  const { shelves, room } = here();
  const block = shelves.find((b) => within(b, at) && bottom <= b.top - LIP);
  if (!block) return bounceOffWall(at, speed, bottom, bounce) || hitX || hitZ;
  const gaps = [
    { axis: 'x', edge: block.low[0] },
    { axis: 'x', edge: block.high[0] },
    { axis: 'z', edge: block.low[1] },
    { axis: 'z', edge: block.high[1] },
  ] as const;
  // 貼著牆的那一邊出不去，不能往那邊推
  const open = gaps.filter(({ axis, edge }) => {
    return axis === 'x'
      ? edge > room.left + 0.5 && edge < room.right - 0.5
      : edge > room.back + 0.5 && edge < room.front - 0.5;
  });
  const [first] = open.sort(
    (a, b) => Math.abs(at[a.axis] - a.edge) - Math.abs(at[b.axis] - b.edge),
  );
  if (!first) return true;
  at[first.axis] = first.edge;
  speed[first.axis] *= -bounce;
  return true;
}

/** 斜著擺的房子、車子：shelves 只記正的，斜的看 blocks */
function under(at: Point, tall: (top: number) => boolean): Block | undefined {
  return here().blocks.find((block) => {
    if (block.turn === undefined || block.top === undefined || !tall(block.top)) return false;
    const [along, across] = measure(block, at);
    return Math.abs(along) < block.halfX && Math.abs(across) < block.halfZ;
  });
}

function bounceOffWall(at: Point, speed: Point, bottom: number, bounce: number): boolean {
  const block = under(at, (top) => bottom <= top - LIP);
  if (!block) return false;
  const [along, across] = measure(block, at);
  const [overX, overZ] = [block.halfX - Math.abs(along), block.halfZ - Math.abs(across)];
  const [cos, sin] = facing(block);
  // 從比較近的那一面推出去；[ux, uz] 是那一面朝外的方向
  const side = overX < overZ ? Math.sign(along) || 1 : Math.sign(across) || 1;
  const [ux, uz] = overX < overZ ? [cos * side, sin * side] : [-sin * side, cos * side];
  const push = Math.min(overX, overZ);
  at.x += ux * push;
  at.z += uz * push;
  const into = speed.x * ux + speed.z * uz;
  if (into >= 0) return true;
  speed.x -= ux * into * (1 + bounce);
  speed.z -= uz * into * (1 + bounce);
  return true;
}

function keepIn(at: Point, speed: Point, axis: 'x' | 'z', bounce: number): boolean {
  const { left, right, back, front } = here().room;
  const [low, high] = axis === 'x' ? [left, right] : [back, front];
  const inside = Math.min(high - SKIN, Math.max(low + SKIN, at[axis]));
  if (inside === at[axis]) return false;
  at[axis] = inside;
  speed[axis] *= -bounce;
  return true;
}
