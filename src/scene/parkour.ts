import { keepClear, standable } from './collide';
import type { Block, Spot } from './terrain';
import { facing, here, within } from './terrain';

/** 翻過去、攀住往上拉、爬上去 */
export type Stunt = 'vault' | 'hoist' | 'climb';
/** 站在哪、腳離地多高 */
export interface Place extends Spot {
  readonly lift: number;
}
/** 做到幾成到幾成之間 */
type Span = readonly [number, number];

/** 手扶在哪裡；沒寫的那隻手照動作擺 */
export interface Grip {
  readonly left: readonly [number, number, number];
  readonly right?: readonly [number, number, number];
  readonly span: Span;
}
/** 一段動作：從哪到哪，什麼時候往上、什麼時候往前 */
export interface Leg {
  readonly stunt: Stunt;
  readonly from: Place;
  readonly to: Place;
  readonly rise: Span;
  readonly onward: Span;
  /** 中間多抬高多少，腳才不會踢到 */
  readonly hump: number;
  readonly grip: Grip;
}
interface Plan {
  readonly heading: number;
  readonly legs: readonly [Leg, ...Leg[]];
}

/** 面前的一道牆：離多遠、多厚、頂端離地多高、往哪個方向 */
interface Wall {
  readonly block: Block;
  readonly gap: number;
  readonly deep: number;
  readonly top: number;
  readonly way: readonly [number, number];
}

/** 要多正對著牆才算 */
const SQUARE = 0.64;
/** 太矮不用翻，太高攀不到 */
const LIMIT = { least: 2.5, vault: 16, climb: 15, most: 31 } as const;
/** 多厚以內翻得過去；翻過去後離牆多遠 */
const VAULT = { deep: 9, clear: 2.8, most: 20 } as const;
/** 爬上去站在離邊緣多遠的地方 */
const LEDGE = 2.6;
/** 攀住的時候腳離頂端多遠、身體離牆多近 */
const HANG = { below: 12.5, close: 1.7 } as const;
/** 兩隻手離身體中線多遠、手腕比檯面高多少 */
const HANDS = { aside: 2.1, above: 0.7 } as const;
/** 站上去的地方可以被推開多少 */
const SLACK = 0.7;

const ease = (t: number, [from, to]: Span): number => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/** 這段動作做到 t（0 到 1）時，人在哪裡 */
export function along({ from, to, rise, onward, hump }: Leg, t: number): Place {
  const go = ease(t, onward);
  return {
    x: from.x + (to.x - from.x) * go,
    z: from.z + (to.z - from.z) * go,
    lift: from.lift + (to.lift - from.lift) * ease(t, rise) + hump * Math.sin(Math.PI * t),
  };
}

const onward = ({ x, z }: Spot, [ux, uz]: Wall['way'], far: number): Spot => {
  return { x: x + ux * far, z: z + uz * far };
};

/** 從這個方塊的四個面，找正對著的那一面 */
function faceOf(block: Block, me: Spot, heading: number): Wall | null {
  if (block.top === undefined) return null;
  const [cos, sin] = facing(block);
  const [a, b] = within(block, me);
  const sides = [
    { at: a, half: block.halfX, off: Math.abs(b) - block.halfZ, axis: [cos, sin] },
    { at: b, half: block.halfZ, off: Math.abs(a) - block.halfX, axis: [-sin, cos] },
  ] as const;
  for (const { at, half, off, axis } of sides) {
    const gap = Math.abs(at) - half;
    const way = [-Math.sign(at) * axis[0], -Math.sign(at) * axis[1]] as const;
    const square = Math.sin(heading) * way[0] + Math.cos(heading) * way[1];
    if (gap <= 0 || off > 0 || square < SQUARE) continue;
    return { block, gap, deep: half * 2, top: block.top - here().room.floor, way };
  }
  return null;
}

/** 面前最近的一道牆；比腳高一點點的不算，那個直接踩上去 */
function wallAhead(me: Place, heading: number, reach: number): Wall | null {
  let best: Wall | null = null;
  for (const block of here().blocks) {
    const wall = faceOf(block, me, heading);
    if (!wall || wall.gap > (best?.gap ?? reach)) continue;
    if (wall.top - me.lift > LIMIT.least) best = wall;
  }
  return best;
}

/** 手扶著牆頂的哪裡：離身體中線多遠、往牆裡多深 */
function hold(me: Spot, { way, top }: Wall, far: number, aside: number): Grip['left'] {
  const { x, z } = onward(me, way, far);
  const high = here().room.floor + top + HANDS.above;
  return [x + way[1] * aside, high, z - way[0] * aside];
}

/** 站得下嗎：不會被旁邊的東西推開 */
function fits(spot: Spot, lift: number): boolean {
  const clear = keepClear(spot, { foot: here().room.floor + lift });
  return Math.hypot(clear.x - spot.x, clear.z - spot.z) < SLACK;
}

function vault(me: Place, wall: Wall, speed: number): Leg | null {
  const { gap, deep, top, way } = wall;
  const rise = top - me.lift;
  if (deep > VAULT.deep || rise > LIMIT.vault) return null;
  const least = gap + deep + VAULT.clear;
  const far = Math.max(least, Math.min(VAULT.most, Math.max(2 * gap + deep, speed * 0.8)));
  const [long, short] = [onward(me, way, far), onward(me, way, least)];
  const to = [long, short].find((spot) => fits(spot, me.lift));
  if (!to) return null;
  const share = (gap + deep / 2) / Math.hypot(to.x - me.x, to.z - me.z);
  return {
    stunt: 'vault',
    from: me,
    to: { ...to, lift: me.lift },
    rise: [0, 1],
    onward: [-0.25, 1.25],
    hump: Math.max(0, rise - 6) / 0.9,
    grip: { left: hold(me, wall, gap + deep / 2, 2.8), span: [share - 0.24, share + 0.14] },
  };
}

function climb(me: Place, wall: Wall): Leg[] | null {
  const { block, gap, deep, top, way } = wall;
  if (block.flimsy || top - me.lift > LIMIT.most) return null;
  const to = onward(me, way, gap + Math.min(LEDGE, deep / 2));
  if (!fits(to, top) || !standable(block)) return null;
  const hands = (span: Span): Grip => {
    const [left, right] = [HANDS.aside, -HANDS.aside].map((off) => hold(me, wall, gap + 0.6, off));
    return { left: left ?? [0, 0, 0], ...(right && { right }), span };
  };
  const mantle = (from: Place, rise: Span): Leg => {
    const goal = { ...to, lift: top };
    return {
      stunt: 'climb',
      from,
      to: goal,
      rise,
      onward: [0, 0.76],
      hump: 0,
      grip: hands([-0.1, 0.5]),
    };
  };
  if (top - me.lift <= LIMIT.climb) return [mantle(me, [0, 0.22])];
  const hung = { ...onward(me, way, Math.max(0, gap - HANG.close)), lift: top - HANG.below };
  const pull: Leg = {
    ...{ stunt: 'hoist', from: me, to: hung, rise: [0, 0.95], onward: [0, 0.4], hump: 0 },
    grip: hands([0.1, 2]),
  };
  return [pull, mantle(hung, [0, 0.3])];
}

/** 面前有東西可以翻、可以爬，就排好動作；沒有就是 null */
export function planStunt(me: Place, heading: number, speed: number): Plan | null {
  const wall = wallAhead(me, heading, 4 + speed * 0.14);
  if (!wall) return null;
  const over = vault(me, wall, speed);
  const [first, ...rest] = over ? [over] : (climb(me, wall) ?? []);
  const [ux, uz] = wall.way;
  return first ? { heading: Math.atan2(ux, uz), legs: [first, ...rest] } : null;
}
