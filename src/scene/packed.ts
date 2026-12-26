/** 壓縮模型檔的共用解法，格式由 render/ 裡的腳本產生 */
export interface Box {
  readonly count: number;
  readonly min: readonly number[];
  readonly size: readonly number[];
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
export function weave<T extends Numbers>(
  planes: Numbers,
  out: T,
  count: number,
  stride: number,
): T {
  const width = planes.length / count;
  for (let axis = 0; axis < width; axis++)
    for (let i = 0; i < count; i++) out[i * stride + axis] = planes[axis * count + i] ?? 0;
  return out;
}

export function positions(entry: Box, raw: Uint16Array): Float32Array {
  const { count, min, size } = entry;
  return Float32Array.from({ length: count * 3 }, (_, i) => {
    const axis = i % 3;
    const part = (raw[axis * count + Math.floor(i / 3)] ?? 0) / 65535;
    return (min[axis] ?? 0) + part * (size[axis] ?? 0);
  });
}

/** 位置和貼圖座標：存跟前一點的差，正負交錯，先放全部低位元組、再放高位元組。每個軸重新開始 */
export function undiff(body: ArrayBuffer, at: number, length: number, count: number): Uint16Array {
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
export function indices(planes: Uint8Array, length: number): Uint32Array {
  let last = 0;
  return Uint32Array.from({ length }, (_, i) => {
    const [a, b, c] = [planes[i], planes[length + i], planes[length * 2 + i]];
    const zigzag = (a ?? 0) | ((b ?? 0) << 8) | ((c ?? 0) << 16);
    last += (zigzag >>> 1) ^ -(zigzag & 1);
    return last;
  });
}

/** 檔案開頭是一段 JSON 目錄，後面是資料 */
export async function open(
  dataUrl: string,
): Promise<{ readonly head: unknown; readonly body: ArrayBuffer }> {
  const file = await inflate(dataUrl);
  const length = new DataView(file).getUint32(0, true);
  const text = new TextDecoder().decode(new Uint8Array(file, 4, length));
  return { head: JSON.parse(text) as unknown, body: file.slice(4 + length) };
}
