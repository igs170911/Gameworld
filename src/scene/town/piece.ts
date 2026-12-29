import * as THREE from 'three';
import type { Box } from '../packed';
import { indices, positions, undiff, weave } from '../packed';

/** 一種材料的一塊；數字欄位是資料在檔案裡的位置。格式由 render/ 裡的腳本產生 */
export interface Piece extends Box {
  readonly name: string;
  /** 貼圖重複幾次，座標是除過的 */
  readonly repeat: number;
  readonly p: number;
  readonly c: number;
  readonly u?: number;
  /** 光影圖上的位置；沒有的話，光已經算在顏色裡 */
  readonly l?: number;
  /** 地面：貼圖照世界座標鋪（一單位幾張），三角形另外存 */
  readonly lay?: number;
  readonly i?: number;
  readonly faces?: number;
  /** 屬於哪一格、哪一種樹 */
  readonly cell?: readonly [number, number];
  readonly kind?: number;
}

/** 光影圖右下角是全白的 */
const LIT = [65503, 32] as const;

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

function faces({ count, i, faces: length = 0 }: Piece, body: ArrayBuffer): Uint32Array {
  return i === undefined ? quads(count) : indices(new Uint8Array(body, i, length * 3), length);
}

/** 貼圖座標：檔案裡有就用，地面就照所在的位置算 */
function picture({ count, u, lay = 0 }: Piece, place: Float32Array, body: ArrayBuffer) {
  if (u !== undefined) return pairs(body, u, count);
  const at = Float32Array.from(
    { length: count * 2 },
    (_, i) => (place[Math.floor(i / 2) * 3 + (i % 2) * 2] ?? 0) * lay,
  );
  return new THREE.BufferAttribute(at, 2);
}

function pairs(body: ArrayBuffer, at: number, count: number): THREE.BufferAttribute {
  const flat = weave(undiff(body, at, count * 2, count), new Uint16Array(count * 2), count, 2);
  return new THREE.BufferAttribute(flat, 2, true);
}

/** 從檔案裡解出一塊的形狀 */
export function shapeOf(piece: Piece, body: ArrayBuffer): THREE.BufferGeometry {
  const { count, l, name } = piece;
  const geometry = new THREE.BufferGeometry();
  const place = positions(piece, undiff(body, piece.p, count * 3, count));
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
  geometry.setAttribute('uv', picture(piece, place, body));
  const leafy = name === 'leaf';
  if (!leafy) {
    const white = (): Uint16Array =>
      Uint16Array.from({ length: count * 2 }, (_, i) => LIT[i % 2] ?? 0);
    const light = l === undefined ? new THREE.BufferAttribute(white(), 2, true) : null;
    geometry.setAttribute('uv1', light ?? pairs(body, l ?? 0, count));
  }
  const tint = tints(body, piece, leafy ? 4 : 3);
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(faces(piece, body), 1));
  return geometry;
}
