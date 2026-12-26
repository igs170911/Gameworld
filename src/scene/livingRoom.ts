import envUrl from './assets/env.webp';
import eyesUrl from './assets/eyes.webp';
import floorUrl from './assets/floor.webp';
import furnitureUrl from './assets/furniture.webp';
import grainUrl from './assets/grain.webp';
import wigUrl from './assets/wig.webp';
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

import type { Place } from './places';

/** 阿嬤家客廳 */
export const LIVING_ROOM: Place = {
  models: [roomModel, peopleModel],
  pictures: {
    env: envUrl,
    eyes: eyesUrl,
    floor: floorUrl,
    furniture: furnitureUrl,
    grain: grainUrl,
    wig: wigUrl,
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
