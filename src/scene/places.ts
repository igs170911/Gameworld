import envUrl from './assets/env.webp';
import eyesUrl from './assets/eyes.webp';
import floorUrl from './assets/floor.webp';
import furnitureUrl from './assets/furniture.webp';
import grainUrl from './assets/grain.webp';
import hairUrl from './assets/hair.webp';
import leafUrl from './assets/leaf.webp';
import marketUrl from './assets/market.webp';
import nightUrl from './assets/night.webp';
import peopleUrl from './assets/people.webp';
import shellUrl from './assets/shell.webp';
import showUrl from './assets/show.webp';
import tableUrl from './assets/table.webp';
import tileUrl from './assets/tile.webp';
import peopleModel from './assets/people.bin?inline';
import roomModel from './assets/room.bin?inline';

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

/** 一個可以走進去的地方要用到的檔案。門外以後要蓋新地方，就再寫一份，走到門口才載入 */
export interface Place {
  readonly models: readonly string[];
  readonly pictures: Readonly<Record<PictureName, string>>;
}

export const LIVING_ROOM: Place = {
  models: [roomModel, peopleModel],
  pictures: {
    env: envUrl,
    eyes: eyesUrl,
    floor: floorUrl,
    furniture: furnitureUrl,
    grain: grainUrl,
    hair: hairUrl,
    leaf: leafUrl,
    market: marketUrl,
    night: nightUrl,
    people: peopleUrl,
    shell: shellUrl,
    show: showUrl,
    table: tableUrl,
    tile: tileUrl,
  },
};
