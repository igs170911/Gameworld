import { open } from '../../packed';
import type { Spot } from '../../terrain';
import file from '../assets/plan.bin?inline';

/** 可以直接過去的地方，面向值得看的東西 */
interface Place extends Spot {
  readonly name: string;
  readonly heading: number;
}

/** 一間房子的大門：門牌幾號、門口在哪、朝哪、是哪一種桌遊的招牌（-1 是還沒掛） */
export interface Door extends Spot {
  readonly number: number;
  readonly heading: number;
  readonly game: number;
}

type Row = readonly number[];
interface Head {
  readonly size: number;
  readonly step: number;
  readonly left: number;
  readonly back: number;
  readonly blocks: readonly Row[];
  readonly rounds: readonly Row[];
  readonly houses: readonly Row[];
  readonly lamps: readonly Row[];
  readonly ponds: readonly Row[];
  readonly flood: readonly Row[];
  readonly paths: readonly Row[];
  readonly places: readonly Place[];
}

/** 每一格地上是什麼，順序跟 render/ 的 extras.py 一樣 */
const LAND = [
  ...(['none', 'young', 'ripe', 'stubble', 'veg', 'weeds', 'wood', 'yard'] as const),
  ...(['road', 'lane', 'water', 'flood', 'house', 'street', 'bare', 'edge'] as const),
] as const;
export type Land = (typeof LAND)[number];

/** 整個小鎮的平面圖：什麼東西在哪裡 */
export interface Survey extends Omit<Head, 'houses'> {
  readonly doors: readonly Door[];
  readonly land: Uint8Array;
}

/** 一串數字兩個兩個是一點 */
export const spotsOf = (row: Row): Spot[] =>
  Array.from({ length: Math.floor(row.length / 2) }, (_, i) => ({
    x: row[i * 2] ?? 0,
    z: row[i * 2 + 1] ?? 0,
  }));

export async function readSurvey(): Promise<Survey> {
  const { head, body } = await open(file);
  // 檔案跟程式一起打包，格式一定對得上
  const { houses, ...rest } = head as Head;
  const doors = houses.map(([number = 0, x = 0, z = 0, heading = 0, game = -1]) => {
    return { number, x, z, heading, game };
  });
  return { ...rest, doors, land: new Uint8Array(body, 0, rest.size ** 2) };
}

/** 這一點的地上是什麼 */
export function landAt({ size, step, left, back, land }: Survey, { x, z }: Spot): Land {
  const [column, row] = [Math.floor((x - left) / step), Math.floor((z - back) / step)];
  const inside = column >= 0 && row >= 0 && column < size && row < size;
  return LAND[inside ? (land[row * size + column] ?? 0) : 15] ?? 'none';
}
