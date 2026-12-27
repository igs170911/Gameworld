/** 平面座標，y 往上 */
interface Point {
  x: number;
  y: number;
  z: number;
}
interface Block {
  readonly low: readonly [number, number];
  readonly high: readonly [number, number];
  readonly top: number;
}

const FLOOR = -7.2;
const ROOM = { left: -17.3, right: 17.3, back: -17.3, front: 21.8 } as const;
const TABLE = { radius: 5.4, top: -0.02, under: -0.9 } as const;
/** 櫃子這些：上面可以放東西，旁邊會擋住 */
const BLOCKS: readonly Block[] = [
  { low: [11.7, -7.3], high: [17.5, 6.3], top: 2.5 },
  { low: [7.2, -17.5], high: [17.2, -10], top: -1.7 },
  { low: [-17, -9], high: [-12, 6], top: -2.2 },
  { low: [-16.7, 6.5], high: [-13.3, 9.9], top: -2.8 },
  { low: [-13.9, 18.1], high: [-3.1, 21.9], top: 8.4 },
];
const LIP = 0.5;

const within = ({ low, high }: Block, { x, z }: Point): boolean =>
  x > low[0] && x < high[0] && z > low[1] && z < high[1];

/** 這個位置的正下方，最高的面在哪 */
export function groundAt(at: Point, bottom: number): number {
  if (Math.hypot(at.x, at.z) < TABLE.radius && bottom > TABLE.under) return TABLE.top;
  const block = BLOCKS.find((b) => within(b, at) && bottom > b.top - LIP);
  return block ? block.top : FLOOR;
}

/** 撞到牆或櫃子側面：推出去、速度反彈。直接改 at 和 speed */
export function bounceOff(at: Point, speed: Point, bottom: number, bounce: number): boolean {
  const hitX = keepIn(at, speed, 'x', bounce);
  const hitZ = keepIn(at, speed, 'z', bounce);
  const block = BLOCKS.find((b) => within(b, at) && bottom <= b.top - LIP);
  if (!block) return hitX || hitZ;
  const gaps = [
    { axis: 'x', edge: block.low[0] },
    { axis: 'x', edge: block.high[0] },
    { axis: 'z', edge: block.low[1] },
    { axis: 'z', edge: block.high[1] },
  ] as const;
  // 貼著牆的那一邊出不去，不能往那邊推
  const open = gaps.filter(({ axis, edge }) => {
    return axis === 'x' ? Math.abs(edge) < 17 : edge > ROOM.back + 0.3 && edge < ROOM.front - 0.3;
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
  const [low, high] = axis === 'x' ? [ROOM.left, ROOM.right] : [ROOM.back, ROOM.front];
  const inside = Math.min(high, Math.max(low, at[axis]));
  if (inside === at[axis]) return false;
  at[axis] = inside;
  speed[axis] *= -bounce;
  return true;
}
