import * as THREE from 'three';
import type { Spot } from '../terrain';
import { FLOOR } from './ground';
import { nearestLamp } from './lamps';
import { onRoad } from './road';
import type { Weather } from './surface';

/** 跟算光影時的太陽同一個方向 */
export const SUN = new THREE.Vector3(-0.52, 0.66, 0.52).normalize();
const HIGH = 200;
/** 影子只算你身邊這一塊 */
const AROUND = 170;
const STRENGTH = 3.2;
/** 走進影子裡，身上慢慢變暗 */
const EASE = 0.12;
/** 路燈多強、照到身上多高的地方 */
const LAMP = 9;
const CHEST = 14;
const SKY = { fine: ['#c9d9f2', '#8d7a63', 1.7], rain: ['#6f8dc4', '#3a332c', 0.42] } as const;
const [SUNNY, LAMPLIT] = [new THREE.Color('#ffe0b4'), new THREE.Color('#ffae5c')];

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

/** 照在人身上的那道光從哪來、多強：太陽，或是最近的那盞路燈 */
class Beam {
  readonly from = SUN.clone();

  strength(at: Spot, rainy: boolean, sunny: number): number {
    if (!rainy) {
      this.from.copy(SUN);
      return STRENGTH * sunny;
    }
    const toward = nearestLamp(at)
      .clone()
      .sub(new THREE.Vector3(at.x, FLOOR + CHEST, at.z));
    const far = toward.length();
    this.from.lerp(toward.normalize(), EASE).normalize();
    return LAMP / (1 + far ** 2 / 1500);
  }
}

/** 街上的陽光，只照在人身上；房子的光影已經算好了 */
export function daylight({ light, dusk }: Pick<Weather, 'light' | 'dusk'>): {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  /** 這個地方曬到多少太陽，0 到 1 */
  shadeAt: (at: Spot) => number;
  follow: (at: Spot) => void;
} {
  const sun = new THREE.DirectionalLight('#ffe0b4', STRENGTH);
  throwShadows(sun);
  const group = new THREE.Group();
  const dome = new THREE.HemisphereLight(...SKY.fine);
  group.add(sun, sun.target, dome);
  const shade = shadeMap(light.value);
  const shadeAt = (at: Spot): number => {
    const { u, v } = onRoad(at);
    return shade(u, v);
  };
  const beam = new Beam();
  let bright = 0;
  return {
    group,
    sun,
    shadeAt,
    follow: (at) => {
      const rainy = dusk.value > 0;
      bright += (beam.strength(at, rainy, shadeAt(at)) - bright) * EASE;
      const [above, below, strength] = rainy ? SKY.rain : SKY.fine;
      dome.color.set(above);
      dome.groundColor.set(below);
      dome.intensity = strength;
      sun.color.copy(rainy ? LAMPLIT : SUNNY);
      sun.intensity = bright;
      sun.target.position.set(at.x, FLOOR, at.z);
      sun.position.copy(sun.target.position).addScaledVector(beam.from, HIGH);
    },
  };
}
