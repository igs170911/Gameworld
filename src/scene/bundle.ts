import * as THREE from 'three';
import type { Box } from './packed';
import { indices, open, positions, undiff, weave } from './packed';

/** 一個零件的描述；數字欄位是資料在檔案裡的位置。格式由 render/export.py 產生 */
interface Entry extends Box {
  readonly name: string;
  readonly veil: boolean;
  readonly atlas: Atlas;
  readonly index: number;
  readonly p: number;
  readonly n: number;
  readonly u: number;
  readonly g: number;
  readonly i: number;
  /** 頂點顏色：葉子的光影 */
  readonly c?: number;
}
export type Atlas = 'shell' | 'floor' | 'furniture' | 'table' | 'leaf';

export interface Part {
  readonly name: string;
  /** 貼圖有透明的地方 */
  readonly veil: boolean;
  readonly atlas: Atlas;
  readonly geometry: THREE.BufferGeometry;
}

function toPart(entry: Entry, body: ArrayBuffer): Part {
  const { count, name, veil, atlas } = entry;
  const geometry = new THREE.BufferGeometry();
  const place = positions(entry, undiff(body, entry.p, count * 3, count));
  const normal = weave(new Int8Array(body, entry.n, count * 3), new Int8Array(count * 4), count, 4);
  const uv = weave(undiff(body, entry.u, count * 2, count), new Uint16Array(count * 2), count, 2);
  const shine = weave(
    new Uint8Array(body, entry.g, count * 2),
    new Uint8Array(count * 4),
    count,
    4,
  );
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  geometry.setAttribute('shine', new THREE.BufferAttribute(shine, 4, true));
  const index = indices(new Uint8Array(body, entry.i, entry.index * 3), entry.index);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  if (entry.c !== undefined) {
    const glow = weave(
      new Uint8Array(body, entry.c, count * 3),
      new Uint8Array(count * 4),
      count,
      4,
    );
    geometry.setAttribute('glow', new THREE.BufferAttribute(glow, 4, true));
  }
  return { name, veil, atlas, geometry };
}

/** 讀出 render/export.py 寫的模型檔 */
export async function unpack(dataUrl: string): Promise<Part[]> {
  const { head, body } = await open(dataUrl);
  // 檔案跟程式一起打包，格式一定對得上
  return (head as Entry[]).map((entry) => toPart(entry, body));
}
