import type { Rail } from './sidle';
import type { Block, Spot } from './terrain';
import { facing, here } from './terrain';

/** 多近才躲得過去、東西至少多高才擋得住、多高以上可以站著躲 */
const NOOK = { near: 11, low: 4, tall: 15 } as const;
/** 背貼著牆，身體中心離牆多遠；離牆角多遠停下來 */
const BACK = 1.75;
const CORNER = 1.2;
/** 探頭：離牆角多近才從旁邊探，探出去多遠；站在旁邊看出去的角度 */
const PEEK = { near: 7, out: 2.6 } as const;

/** 可以躲的地方 */
export interface Nook extends Rail {
  /** 躲在哪一點 */
  readonly spot: Spot;
  /** 背對牆的方向 */
  readonly heading: number;
  /** 只到腰，要蹲著躲 */
  readonly low: boolean;
}

interface Side {
  readonly gap: number;
  readonly nook: Nook;
}

const dot = (a: Spot, b: Spot): number => a.x * b.x + a.z * b.z;

/** 方塊的四面：朝外的方向、離中心多遠、半寬 */
function wallsOf(block: Block): { out: Spot; thick: number; wide: number }[] {
  const [cos, sin] = facing(block);
  const { halfX, halfZ } = block;
  return [
    { out: { x: cos, z: sin }, thick: halfX, wide: halfZ },
    { out: { x: -cos, z: -sin }, thick: halfX, wide: halfZ },
    { out: { x: -sin, z: cos }, thick: halfZ, wide: halfX },
    { out: { x: sin, z: -cos }, thick: halfZ, wide: halfX },
  ];
}

/** 站在這裡，方塊的每一面能不能躲；太遠、太窄、站在另一邊的不算 */
function sidesOf(block: Block, spot: Spot, floor: number): Side[] {
  const from = { x: spot.x - block.x, z: spot.z - block.z };
  return wallsOf(block).flatMap(({ out, thick, wide }) => {
    const along = { x: -out.z, z: out.x };
    const [gap, aside] = [dot(from, out) - thick, dot(from, along)];
    const room = wide - CORNER;
    const far = Math.hypot(gap, Math.max(0, Math.abs(aside) - wide));
    if (gap < 0 || room < CORNER || far > NOOK.near) return [];
    const place = (t: number): Spot => ({
      x: block.x + out.x * (thick + BACK) + along.x * t,
      z: block.z + out.z * (thick + BACK) + along.z * t,
    });
    const nook = {
      ...{ out, ends: [place(-room), place(room)] as const },
      spot: place(Math.min(room, Math.max(-room, aside))),
      heading: Math.atan2(out.x, out.z),
      low: (block.top ?? floor) < floor + NOOK.tall,
    };
    return [{ gap: far, nook }];
  });
}

/** 附近有沒有牆、車子可以躲；沒有就是 null */
export function nookNear(spot: Spot): Nook | null {
  const { blocks, room } = here();
  return (
    blocks
      .filter(({ top }) => (top ?? -Infinity) > room.floor + NOOK.low)
      .flatMap((block) => sidesOf(block, spot, room.floor))
      .reduce<Side | null>((best, side) => {
        return !best || side.gap < best.gap ? side : best;
      }, null)?.nook ?? null
  );
}

/** 從哪裡探出去：矮的直接站起來；高的走到比較近、也朝著那邊的牆角外面 */
export function peekFrom({ ends, low }: Nook, at: Spot, toward: number): Spot {
  if (low) return at;
  const [ux, uz] = [Math.sin(toward), Math.cos(toward)];
  const far = (end: Spot): number => Math.hypot(end.x - at.x, end.z - at.z);
  const aim = (end: Spot): number => far(end) - 2 * ((end.x - at.x) * ux + (end.z - at.z) * uz);
  const [first, second] = ends;
  const [end, other] = aim(first) < aim(second) ? [first, second] : [second, first];
  if (far(end) > PEEK.near) return at;
  const long = Math.max(0.1, Math.hypot(end.x - other.x, end.z - other.z));
  const share = (PEEK.out + CORNER) / long;
  return { x: end.x + (end.x - other.x) * share, z: end.z + (end.z - other.z) * share };
}
