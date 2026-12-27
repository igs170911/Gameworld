import * as THREE from 'three';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { besideRoad } from './road';

/** 路邊的小土地公廟。位置跟 render/street/shrine.py 一樣 */
export const SHRINE = 'shrine';
const HALL = { ahead: 72.25, aside: -8.7, size: [27, 24, 26] } as const;
/** 站在供桌前面這個範圍就能拜 */
const KNEEL = { ahead: 72.25, aside: -6.6, reach: 14 } as const;

/** 看不見的方塊：點到廟身就是要拜拜 */
export function shrineTarget(): THREE.Mesh {
  const { x, z, along } = besideRoad(HALL.ahead, HALL.aside);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...HALL.size));
  mesh.position.set(x, FLOOR + HALL.size[1] / 2, z);
  mesh.rotation.y = along;
  mesh.name = SHRINE;
  mesh.updateMatrixWorld();
  return mesh;
}

export function atShrine({ x, z }: Spot): boolean {
  const spot = besideRoad(KNEEL.ahead, KNEEL.aside);
  return Math.hypot(x - spot.x, z - spot.z) < KNEEL.reach;
}
