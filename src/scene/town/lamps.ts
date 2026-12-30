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
  // 香腸攤棚子下的燈泡
  [29.5, 8.18, 2.04],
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
/** 手工那條街上，會把旁邊照亮的 */
export const LAMPS: readonly THREE.Vector3[] = [...BULBS, hang(ALTAR)];
/** 著色器一次只算得動這麼多盞：離你最近的這幾盞，走遠了就換 */
export const LIT: readonly THREE.Vector3[] = LAMPS.map((lamp) => lamp.clone());

/** 光暈看得到多遠 */
const SEEN = 3000;

/** 整個小鎮的路燈 */
export class Lights {
  /** 看得到光暈的燈泡 */
  bulbs: readonly THREE.Vector3[] = BULBS;
  private readonly all: readonly THREE.Vector3[];

  /** 其他路上的：[x, z, 多高] */
  constructor(others: readonly (readonly number[])[]) {
    const more = others.map(([x = 0, z = 0, high = 0]) => new THREE.Vector3(x, FLOOR + high, z));
    this.all = [...LAMPS, ...more];
  }

  /** 換成離這裡最近的幾盞 */
  gather(at: Spot): void {
    const far = (lamp: THREE.Vector3): number => Math.hypot(lamp.x - at.x, lamp.z - at.z);
    const sorted = this.all.filter((lamp) => far(lamp) < SEEN).sort((a, b) => far(a) - far(b));
    LIT.forEach((lamp, i) => {
      lamp.copy(sorted[i] ?? new THREE.Vector3(at.x, FLOOR + 1e5, at.z));
    });
    const altar = LAMPS.at(-1);
    this.bulbs = sorted.filter((lamp) => lamp !== altar);
  }
}

/** 離這裡最近的路燈 */
export function nearestLamp({ x, z }: Spot): THREE.Vector3 {
  const far = (lamp: THREE.Vector3): number => Math.hypot(lamp.x - x, lamp.z - z);
  return LIT.reduce((best, lamp) => (far(lamp) < far(best) ? lamp : best));
}
