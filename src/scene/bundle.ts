import * as THREE from 'three';

/** 一個零件的描述；數字欄位是資料在檔案裡的位置。格式由 render/export.py 產生 */
interface Entry {
  readonly name: string;
  readonly veil: boolean;
  readonly atlas: Atlas;
  readonly count: number;
  readonly index: number;
  readonly min: readonly number[];
  readonly size: readonly number[];
  readonly p: number;
  readonly n: number;
  readonly u: number;
  readonly g: number;
  readonly i: number;
  /** 頂點顏色：頭髮和葉子的光影 */
  readonly c?: number;
  readonly m?: number;
  readonly h?: number;
  readonly moods?: readonly number[];
  readonly neck?: readonly number[];
}
export type Atlas = 'shell' | 'floor' | 'furniture' | 'table' | 'people' | 'eyes' | 'hair' | 'leaf';

export interface Part {
  readonly name: string;
  /** 頭髮、眉毛、眼鏡：貼圖有透明的地方 */
  readonly veil: boolean;
  readonly atlas: Atlas;
  readonly geometry: THREE.BufferGeometry;
  /** 每種表情最大移動多少；不是人就是空的 */
  readonly moods: readonly number[];
  readonly neck: readonly number[];
}

/** 模型包在那張地圖的程式裡（data: 網址），解開來 */
async function inflate(dataUrl: string): Promise<ArrayBuffer> {
  const text = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const packed = Uint8Array.from(text, (char) => char.charCodeAt(0));
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).arrayBuffer();
}

type Numbers = Uint8Array | Int8Array | Uint16Array;

/** 檔案裡先放全部的 x、再放全部的 y（比較好壓縮），這裡排回 xyzxyz */
function weave<T extends Numbers>(planes: Numbers, out: T, count: number, stride: number): T {
  const width = planes.length / count;
  for (let axis = 0; axis < width; axis++)
    for (let i = 0; i < count; i++) out[i * stride + axis] = planes[axis * count + i] ?? 0;
  return out;
}

function positions(entry: Entry, raw: Uint16Array): Float32Array {
  const { count, min, size } = entry;
  return Float32Array.from({ length: count * 3 }, (_, i) => {
    const axis = i % 3;
    const part = (raw[axis * count + Math.floor(i / 3)] ?? 0) / 65535;
    return (min[axis] ?? 0) + part * (size[axis] ?? 0);
  });
}

/** 位置和貼圖座標：存跟前一點的差，正負交錯，先放全部低位元組、再放高位元組。每個軸重新開始 */
function undiff(body: ArrayBuffer, at: number, length: number, count: number): Uint16Array {
  const low = new Uint8Array(body, at, length);
  const high = new Uint8Array(body, at + length, length);
  let last = 0;
  return Uint16Array.from({ length }, (_, i) => {
    if (i % count === 0) last = 0;
    const zigzag = (low[i] ?? 0) | ((high[i] ?? 0) << 8);
    last += (zigzag >>> 1) ^ -(zigzag & 1);
    return last;
  });
}

/** 三角形編號存成跟前一個的差，正負交錯，拆成三個位元組 */
function indices(planes: Uint8Array, length: number): Uint32Array {
  let last = 0;
  return Uint32Array.from({ length }, (_, i) => {
    const [a, b, c] = [planes[i], planes[length + i], planes[length * 2 + i]];
    const zigzag = (a ?? 0) | ((b ?? 0) << 8) | ((c ?? 0) << 16);
    last += (zigzag >>> 1) ^ -(zigzag & 1);
    return last;
  });
}

/** 五種表情各一組位移；第一組多出來的欄位放「頭轉動時跟著轉多少」 */
function addMoods(geometry: THREE.BufferGeometry, entry: Entry, body: ArrayBuffer): void {
  const { count, m, h, moods = [] } = entry;
  if (m === undefined || h === undefined) return;
  moods.forEach((_, i) => {
    const planes = new Int8Array(body, m + i * count * 3, count * 3);
    const data = weave(planes, new Int8Array(count * 4), count, 4);
    geometry.setAttribute(`mood${i}`, new THREE.BufferAttribute(data, 4, true));
  });
  const head = weave(new Uint8Array(body, h, count), new Uint8Array(count * 4), count, 4);
  geometry.setAttribute('head', new THREE.BufferAttribute(head, 4, true));
}

function toPart(entry: Entry, body: ArrayBuffer): Part {
  const { count, name, veil, atlas, moods = [], neck = [] } = entry;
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
  addMoods(geometry, entry, body);
  return { name, veil, atlas, geometry, moods, neck };
}

/** 讀出 render/export.py 寫的模型檔 */
export async function unpack(dataUrl: string): Promise<Part[]> {
  const file = await inflate(dataUrl);
  const length = new DataView(file).getUint32(0, true);
  const text = new TextDecoder().decode(new Uint8Array(file, 4, length));
  const body = file.slice(4 + length);
  // 檔案跟程式一起打包，格式一定對得上
  return (JSON.parse(text) as Entry[]).map((entry) => toPart(entry, body));
}
