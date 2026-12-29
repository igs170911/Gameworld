import type { Block, Terrain } from './terrain';

const SOFA: Block = { x: -14.5, z: -1.5, halfX: 2.6, halfZ: 7.5, top: -2.4 };
const ALTAR: Block = { x: 14.2, z: -0.5, halfX: 2.5, halfZ: 6.8 };
const BOOKSHELF: Block = { x: -8.5, z: 20, halfX: 5, halfZ: 1.9 };

/** 阿嬤家客廳哪裡能走、哪裡會撞到 */
export const LIVING_ROOM_GROUND: Terrain = {
  room: { left: -17.5, right: 17.5, back: -17.5, front: 22, floor: -7.2, ceiling: 18 },
  // 桌子、自己的椅子、三個人、電視櫃、電扇、盆栽、椅子
  rounds: [
    { x: 0, z: 0, radius: 5.4 },
    { x: 0, z: 8, radius: 1.7 },
    { x: 6.3, z: -5, radius: 2.6 },
    { x: 0, z: -8, radius: 2.6 },
    { x: -6.3, z: -5, radius: 2.6 },
    { x: 12.6, z: -14.2, radius: 4.4 },
    { x: -10.5, z: -13, radius: 1.6 },
    { x: -14.4, z: -14.6, radius: 1.6 },
    { x: -15, z: 8.2, radius: 2 },
    { x: 14.2, z: 17.8, radius: 2.4 },
    { x: 14, z: 11, radius: 2.6 },
  ],
  blocks: [SOFA, ALTAR, BOOKSHELF],
  shelves: [
    { low: [11.7, -7.3], high: [17.5, 6.3], top: 2.5 },
    { low: [7.2, -17.5], high: [17.2, -10], top: -1.7 },
    { low: [-17, -9], high: [-12, 6], top: -2.2 },
    { low: [-16.7, 6.5], high: [-13.3, 9.9], top: -2.8 },
    { low: [-13.9, 18.1], high: [-3.1, 21.9], top: 8.4 },
  ],
  table: { x: 0, z: 0, radius: 5.4, top: -0.02, under: -0.9 },
  circle: { x: 0, z: -1.5, radius: 10.6 },
  corners: [
    { x: -10, z: 13 },
    { x: 10, z: 13 },
    { x: 3, z: -14.5 },
    { x: 9.8, z: -8.4 },
  ],
  rest: { x: SOFA.x + 0.4, z: SOFA.z, heading: Math.PI / 2 },
};
