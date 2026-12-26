export type PictureName =
  | 'env'
  | 'eyes'
  | 'floor'
  | 'furniture'
  | 'grain'
  | 'hair'
  | 'leaf'
  | 'market'
  | 'night'
  | 'people'
  | 'shell'
  | 'show'
  | 'table'
  | 'tile';

/** 一個可以走進去的地方要用到的檔案。要蓋新地方就再寫一份，加進 MAPS */
export interface Place {
  readonly models: readonly string[];
  readonly pictures: Readonly<Record<PictureName, string>>;
}

/** 每張地圖自己一包，走到了才下載。加新地方就在這裡加一行 */
const MAPS = {
  livingRoom: async () => (await import('./livingRoom')).LIVING_ROOM,
} as const;
export type MapName = keyof typeof MAPS;

export const fetchMap = (name: MapName): Promise<Place> => MAPS[name]();
