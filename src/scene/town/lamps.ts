import * as THREE from 'three';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { besideRoad } from './road';

/** 路燈：沿路幾公尺、離路中線幾公尺、燈泡多高。跟 render/street/lay.py 的電線桿一樣 */
const POSTS = [
  [-26, -4.8, 6.9],
  [46, -5.7, 6.4],
  [59, 4.6, 6.4],
  [96, -5, 6.4],
  [124, -5.4, 4.4],
  [146, 4.4, 6.9],
  [153.8, -4.8, 4.4],
  [218, -5.2, 4.4],
  [224.5, 4.4, 7.4],
  [248, -4.8, 4.4],
  [271, 4.1, 7.4],
  [306, -4.7, 4.4],
  // 阿嬤家門口的燈
  [3, -8.4, 3.1],
] as const;

/** 小廟神龕裡透出來的光，和簷下兩顆燈籠 */
const ALTAR = [72.25, -7.3, 1.95] as const;
const PAIR = [
  [70.83, -7.82, 2.02],
  [73.67, -7.82, 2.02],
] as const;

type Hung = readonly [ahead: number, aside: number, high: number];

const hang = ([ahead, aside, high]: Hung): THREE.Vector3 => {
  const { x, z } = besideRoad(ahead, aside);
  return new THREE.Vector3(x, FLOOR + high * 10, z);
};

/** 看得到燈泡和光暈的 */
export const BULBS: readonly THREE.Vector3[] = POSTS.map(hang);
export const LANTERNS: readonly THREE.Vector3[] = PAIR.map(hang);
/** 會把旁邊照亮的 */
export const LAMPS: readonly THREE.Vector3[] = [...BULBS, hang(ALTAR)];

/** 離這裡最近的路燈 */
export function nearestLamp({ x, z }: Spot): THREE.Vector3 {
  const far = (lamp: THREE.Vector3): number => Math.hypot(lamp.x - x, lamp.z - z);
  return LAMPS.reduce((best, lamp) => (far(lamp) < far(best) ? lamp : best));
}
