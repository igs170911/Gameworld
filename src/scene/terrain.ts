import type { Pond } from './pond';

/** 地板上的一個位置 */
export interface Spot {
  readonly x: number;
  readonly z: number;
}
/** 方方的東西：中心，和離中心多遠算撞到 */
export interface Block extends Spot {
  readonly halfX: number;
  readonly halfZ: number;
  /** 斜著擺的話轉了多少（弧度，從 x 往 z 轉） */
  readonly turn?: number;
  /** 頂端多高，鏡頭不能穿過去；沒寫就只擋人 */
  readonly top?: number;
  /** 樹叢、機車：可以翻過去，但是不能站在上面 */
  readonly flimsy?: boolean;
}
/** 圓的東西 */
interface Round extends Spot {
  readonly radius: number;
}
/** 可以放東西的檯面 */
export interface Shelf {
  readonly low: readonly [number, number];
  readonly high: readonly [number, number];
  readonly top: number;
}

/** 一張地圖的地形：走路、丟東西、鏡頭都只看這一份 */
export interface Terrain {
  readonly room: {
    readonly left: number;
    readonly right: number;
    readonly back: number;
    readonly front: number;
    readonly floor: number;
    readonly ceiling: number;
  };
  readonly rounds: readonly Round[];
  readonly blocks: readonly Block[];
  readonly shelves: readonly Shelf[];
  /** 可以下去游泳的水塘 */
  readonly ponds?: readonly Pond[];
  /** 地圖的邊界，走到這裡就過不去；沒寫就只看 room */
  readonly edge?: Round;
  /** 桌子：桌面和桌底的高度 */
  readonly table: Round & { readonly top: number; readonly under: number };
  /** 牌桌和圍著坐的人，走過去要從外面繞 */
  readonly circle: Round;
  /** 逃跑的時候往哪裡躲 */
  readonly corners: readonly Spot[];
  /** 可以坐下來休息的地方 */
  readonly rest: Spot & { readonly heading: number };
}

let current: Terrain | null = null;

/** 走進一張地圖 */
export function arrive(terrain: Terrain): void {
  current = terrain;
}

/** 現在在哪張地圖上 */
export function here(): Terrain {
  if (!current) throw new Error('還沒走進任何一張地圖');
  return current;
}

/** 方塊自己的 x 軸朝哪 */
export function facing({ turn = 0 }: Block): readonly [number, number] {
  return [Math.cos(turn), Math.sin(turn)];
}

/** 從方塊中心看，這個點在哪：沿著長邊、沿著短邊 */
export function within(block: Block, { x, z }: Spot): readonly [number, number] {
  const [cos, sin] = facing(block);
  const [dx, dz] = [x - block.x, z - block.z];
  return [dx * cos + dz * sin, dz * cos - dx * sin];
}
