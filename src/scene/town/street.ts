import * as THREE from 'three';
import { open } from '../packed';
import streetModel from './assets/street.bin?inline';
import { LIT } from './lamps';
import type { Piece } from './piece';
import { shapeOf } from './piece';
import type { Pictures } from './pictures';
import type { Weather } from './surface';
import { pictureOf, surface } from './surface';

interface Street {
  readonly group: THREE.Group;
  readonly weather: Weather;
  /** 風吹過去，葉子動一動 */
  breathe(time: number): void;
}

/** 把整條街鋪好：同一種材料、同一段路是一個 mesh */
export async function layStreet(pictures: Pictures, haze: string): Promise<Street> {
  const { head, body } = await open(streetModel);
  const weather: Weather = {
    time: { value: 0 },
    haze: { value: new THREE.Color(haze) },
    light: { value: pictures.light },
    sky: { value: pictures.sky },
    dusk: { value: 0 },
    lamps: { value: LIT },
    beamAt: { value: new THREE.Vector3() },
    beamTo: { value: new THREE.Vector3() },
    mirror: { value: null },
    mirrorMatrix: { value: new THREE.Matrix4() },
    mirrored: { value: 0 },
  };
  const group = new THREE.Group();
  // 檔案跟程式一起打包，格式一定對得上
  for (const piece of head as Piece[]) {
    const material = surface(piece, pictures.get(pictureOf(piece.name)) ?? null, weather);
    const mesh = new THREE.Mesh(shapeOf(piece, body), material);
    mesh.name = piece.name;
    mesh.receiveShadow = material.lights;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return {
    group,
    weather,
    breathe: (time) => {
      weather.time.value = time;
    },
  };
}
