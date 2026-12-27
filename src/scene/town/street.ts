import * as THREE from 'three';
import type { Box } from '../packed';
import { open, positions, undiff, weave } from '../packed';
import streetModel from './assets/street.bin?inline';
import { LAMPS } from './lamps';
import type { Pictures } from './pictures';
import type { Weather } from './surface';
import { pictureOf, surface } from './surface';

/** 一種材料在一段路上的所有面；數字欄位是資料在檔案裡的位置。格式由 render/street/bake.py 產生 */
interface Piece extends Box {
  readonly name: string;
  /** 貼圖重複幾次，座標是除過的 */
  readonly repeat: number;
  readonly p: number;
  readonly u: number;
  readonly c: number;
  /** 光影圖上的位置；葉子沒有，它的光記在顏色裡 */
  readonly l?: number;
}

/** 顏色也是存跟前一點的差 */
function tints(body: ArrayBuffer, piece: Piece, width: number): Uint8Array {
  const { count, c } = piece;
  const planes = new Uint8Array(body.slice(c, c + count * width));
  for (let i = 0; i < planes.length; i++)
    if (i % count !== 0) planes[i] = (planes[i] ?? 0) + (planes[i - 1] ?? 0);
  return weave(planes, new Uint8Array(count * 4), count, 4);
}

/** 每四個點是一片，切成兩個三角形；最後一點都是同一個，整片窗戶才會一起亮 */
function quads(count: number): Uint32Array {
  const order = [1, 2, 0, 2, 3, 0] as const;
  const length = (count / 4) * 6;
  return Uint32Array.from({ length }, (_, i) => Math.floor(i / 6) * 4 + (order[i % 6] ?? 0));
}

function shape(piece: Piece, body: ArrayBuffer): THREE.BufferGeometry {
  const { count, l } = piece;
  const geometry = new THREE.BufferGeometry();
  const flat = (at: number): THREE.BufferAttribute =>
    new THREE.BufferAttribute(
      weave(undiff(body, at, count * 2, count), new Uint16Array(count * 2), count, 2),
      2,
      true,
    );
  const place = positions(piece, undiff(body, piece.p, count * 3, count));
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
  geometry.setAttribute('uv', flat(piece.u));
  if (l !== undefined) geometry.setAttribute('uv1', flat(l));
  const tint = tints(body, piece, l === undefined ? 4 : 3);
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(quads(count), 1));
  return geometry;
}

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
    lamps: { value: LAMPS },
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
    const mesh = new THREE.Mesh(shape(piece, body), material);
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
