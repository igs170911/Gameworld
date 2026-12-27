import * as THREE from 'three';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { onRoad } from './road';

/** 跟算光影時的太陽同一個方向 */
export const SUN = new THREE.Vector3(-0.52, 0.66, 0.52).normalize();
const HIGH = 200;
/** 影子只算你身邊這一塊 */
const AROUND = 170;
const STRENGTH = 3.2;
/** 走進影子裡，身上慢慢變暗 */
const EASE = 0.12;

/** 光影圖裡地面那塊縮小，知道腳下有沒有曬到太陽 */
function shadeMap({ image }: THREE.Texture): (u: number, v: number) => number {
  const canvas = document.createElement('canvas');
  const size = (canvas.width = canvas.height = 512);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen?.drawImage(image as HTMLImageElement, 0, 0, size, size);
  return (u, v) => {
    const spot = pen?.getImageData(Math.floor(u * size), Math.floor(v * size), 1, 1).data;
    return THREE.MathUtils.smoothstep((spot?.[0] ?? 255) / 255, 0.52, 0.74);
  };
}

function throwShadows({ shadow }: THREE.DirectionalLight): void {
  const { camera } = shadow;
  [camera.left, camera.right] = [-AROUND, AROUND];
  [camera.top, camera.bottom] = [AROUND, -AROUND];
  [camera.near, camera.far] = [10, HIGH * 2.5];
  shadow.mapSize.set(1024, 1024);
  shadow.bias = -0.002;
  shadow.radius = 2;
}

/** 街上的陽光，只照在人身上；房子的光影已經算好了 */
export function daylight(light: THREE.Texture): {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  /** 這個地方曬到多少太陽，0 到 1 */
  shadeAt: (at: Spot) => number;
  follow: (at: Spot) => void;
} {
  const sun = new THREE.DirectionalLight('#ffe0b4', STRENGTH);
  throwShadows(sun);
  const group = new THREE.Group();
  group.add(sun, sun.target, new THREE.HemisphereLight('#c9d9f2', '#8d7a63', 1.7));
  const shade = shadeMap(light);
  const shadeAt = (at: Spot): number => {
    const { u, v } = onRoad(at);
    return shade(u, v);
  };
  let bright = 0;
  return {
    group,
    sun,
    shadeAt,
    follow: (at) => {
      bright += (shadeAt(at) - bright) * EASE;
      sun.intensity = STRENGTH * bright;
      sun.target.position.set(at.x, FLOOR, at.z);
      sun.position.copy(sun.target.position).addScaledVector(SUN, HIGH);
    },
  };
}
