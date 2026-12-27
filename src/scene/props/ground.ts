import type { Shelf } from '../terrain';
import { here } from '../terrain';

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
  return block ? block.top : room.floor;
}

/** 撞到牆或櫃子側面：推出去、速度反彈。直接改 at 和 speed */
export function bounceOff(at: Point, speed: Point, bottom: number, bounce: number): boolean {
  const hitX = keepIn(at, speed, 'x', bounce);
  const hitZ = keepIn(at, speed, 'z', bounce);
  const { shelves, room } = here();
  const block = shelves.find((b) => within(b, at) && bottom <= b.top - LIP);
  if (!block) return hitX || hitZ;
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

function keepIn(at: Point, speed: Point, axis: 'x' | 'z', bounce: number): boolean {
  const { left, right, back, front } = here().room;
  const [low, high] = axis === 'x' ? [left, right] : [back, front];
  const inside = Math.min(high - SKIN, Math.max(low + SKIN, at[axis]));
  if (inside === at[axis]) return false;
  at[axis] = inside;
  speed[axis] *= -bounce;
  return true;
}
