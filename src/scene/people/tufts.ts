/** 髮片攤開後的頂點：每一撮是一條往外長的帶子 */
export interface Tufts {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  /** 頭髮往哪個方向長，反光才會繞著頭一圈 */
  readonly along: Float32Array;
  readonly uv: Float32Array;
  readonly index: Uint32Array;
}

type Point = readonly [number, number, number];

/** 檔案裡的單位：髮根、每一節最長、最寬 */
const ROOT = 1 / 4096;
const STEP = 0.4 / 127;
const WIDTH = 0.3 / 255;
const ROLL = Math.PI / 2 / 127;
const LEAD = 10;
/** 髮絲圖裡有幾束 */
const BUNDLES = 8;

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: Point, s: number, b: Point, t: number): Point => [
  a[0] * s + b[0] * t,
  a[1] * s + b[1] * t,
  a[2] * s + b[2] * t,
];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function unit(a: Point): Point {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
}

interface Lock {
  readonly spine: readonly Point[];
  readonly width: number;
  readonly roll: number;
  readonly edges: readonly [number, number];
}

const triple = (view: DataView, at: number): Point => [
  view.getInt16(at, true) * ROOT,
  view.getInt16(at + 2, true) * ROOT,
  view.getInt16(at + 4, true) * ROOT,
];

function readLock(view: DataView, at: number, segments: number): Lock {
  let tip = triple(view, at);
  const spine = [tip];
  for (let k = 0; k < segments; k += 1) {
    const from = at + LEAD + k * 3;
    const move: Point = [view.getInt8(from), view.getInt8(from + 1), view.getInt8(from + 2)];
    tip = mix(tip, 1, move, STEP);
    spine.push(tip);
  }
  const look = view.getUint8(at + 7);
  const left = ((look % BUNDLES) + 0.03) / BUNDLES;
  const right = ((look % BUNDLES) + 0.97) / BUNDLES;
  return {
    spine,
    width: view.getUint8(at + 6) * WIDTH,
    roll: view.getInt8(at + 8) * ROLL,
    edges: look < BUNDLES ? [left, right] : [right, left],
  };
}

function readLocks(view: DataView): Lock[] {
  const locks: Lock[] = [];
  let at = 8;
  while (at < view.byteLength) {
    const count = view.getUint16(at, true);
    const segments = view.getUint16(at + 2, true);
    const size = LEAD + segments * 3 + ((segments * 3) % 2);
    at += 4;
    for (let i = 0; i < count; i += 1) locks.push(readLock(view, at + i * size, segments));
    at += count * size;
  }
  return locks;
}

/** 一點一點往陣列後面放 */
class Pile {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly along: number[] = [];
  readonly uv: number[] = [];
  readonly index: number[] = [];

  add(lock: Lock, centre: Point): void {
    const { spine, width, roll, edges } = lock;
    const last = spine.length - 1;
    spine.forEach((point, k) => {
      const t = k / last;
      const tangent = unit(minus(spine[Math.min(k + 1, last)] ?? point, spine[k - 1] ?? point));
      const out = unit(minus(point, centre));
      const flat = unit(cross(tangent, out));
      const side = mix(flat, Math.cos(roll), out, Math.sin(roll));
      // 髮尾收窄
      const half = (width * (1 - 0.35 * t * t)) / 2;
      if (k > 0) this.stitch();
      this.vertex(mix(point, 1, side, -half), unit(mix(out, 1, side, -0.4)), tangent);
      this.vertex(mix(point, 1, side, half), unit(mix(out, 1, side, 0.4)), tangent);
      this.uv.push(edges[0], 0.01 + 0.98 * t, edges[1], 0.01 + 0.98 * t);
    });
  }

  private vertex(at: Point, normal: Point, along: Point): void {
    this.position.push(...at);
    this.normal.push(...normal);
    this.along.push(...along);
  }

  /** 跟上一節接起來 */
  private stitch(): void {
    const next = this.position.length / 3;
    this.index.push(next - 2, next - 1, next, next, next - 1, next + 1);
  }
}

/** 頭髮的檔案只記每一撮怎麼長，在這裡展開成三角形 */
export function comb(file: ArrayBuffer): Tufts {
  const view = new DataView(file);
  const centre = triple(view, 0);
  const pile = new Pile();
  for (const lock of readLocks(view)) pile.add(lock, centre);
  return {
    position: Float32Array.from(pile.position),
    normal: Float32Array.from(pile.normal),
    along: Float32Array.from(pile.along),
    uv: Float32Array.from(pile.uv),
    index: Uint32Array.from(pile.index),
  };
}
