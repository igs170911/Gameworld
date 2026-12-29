import * as THREE from 'three';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { besideRoad } from './road';

/** 路燈：沿路幾公尺、離路中線幾公尺、燈泡多高。跟 render/street/lay.py 的電線桿一樣 */
const POSTS = [
  [43.2, -3.85, 7.8],
  [64, 3.1, 6.7],
  [93.9, -2.6, 6.8],
  [132.4, 3.55, 6.9],
  [160.8, -3.45, 6.8],
  [224.8, -3.6, 6.9],
  [245.6, -3.85, 6.8],
  [258.3, 2.7, 7],
  [281.6, -4, 9.2],
  [300, -3.55, 7],
  // 阿嬤家門口的燈
  [-3.1, -5.25, 2.2],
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
