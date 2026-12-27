import envUrl from './assets/env.webp';
import floorUrl from './assets/floor.webp';
import furnitureUrl from './assets/furniture.webp';
import grainUrl from './assets/grain.webp';
import leafUrl from './assets/leaf.webp';
import doorwayUrl from './assets/doorway.webp';
import streetUrl from './assets/street.webp';
import shellUrl from './assets/shell.webp';
import showUrl from './assets/show.webp';
import tableUrl from './assets/table.webp';
import tileUrl from './assets/tile.webp';
import roomModel from './assets/room.bin?inline';

import { LIVING_ROOM_GROUND } from './livingRoomGround';
import type { Place } from './places';

/** 阿嬤家客廳 */
export const LIVING_ROOM: Place = {
  ground: LIVING_ROOM_GROUND,
  chairs: [
    { who: 'uncle', seat: 1, x: 5.5, y: 4.6, z: -4.4, heading: -0.9 },
    { who: 'grandma', seat: 2, x: 0, y: 4, z: -7, heading: 0 },
    { who: 'cousin', seat: 3, x: -5.5, y: 4.4, z: -4.4, heading: 0.9 },
  ],
  models: [roomModel],
  pictures: {
    env: envUrl,
    floor: floorUrl,
    furniture: furnitureUrl,
    grain: grainUrl,
    leaf: leafUrl,
    doorway: doorwayUrl,
    street: streetUrl,
    shell: shellUrl,
    show: showUrl,
    table: tableUrl,
    tile: tileUrl,
  },
};
