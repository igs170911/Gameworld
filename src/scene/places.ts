import type { Seat } from '../rules/types';
import type { Spot3, Who } from './cast';
import type { Terrain } from './terrain';

export type PictureName =
  | 'env'
  | 'floor'
  | 'furniture'
  | 'grain'
  | 'leaf'
  | 'doorway'
  | 'street'
  | 'shell'
  | 'show'
  | 'table'
  | 'tile';

/** 牌桌邊的一張椅子和坐在上面的人；y 是坐著時頭的高度 */
interface Chair extends Spot3 {
  readonly who: Who;
  readonly seat: Seat;
  /** 面向的角度，0 是面向你 */
  readonly heading: number;
}

/** 一個可以走進去的地方：檔案、地形、誰坐在哪。要蓋新地方就再寫一份，加進 MAPS */
export interface Place {
  readonly ground: Terrain;
  readonly chairs: readonly Chair[];
  readonly models: readonly string[];
  readonly pictures: Readonly<Record<PictureName, string>>;
}

/** 每張地圖自己一包，走到了才下載。加新地方就在這裡加一行 */
const MAPS = {
  livingRoom: async () => (await import('./livingRoom')).LIVING_ROOM,
} as const;
export type MapName = keyof typeof MAPS;

export const fetchMap = (name: MapName): Promise<Place> => MAPS[name]();
