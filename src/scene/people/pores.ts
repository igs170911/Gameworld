import * as THREE from 'three';

/** 毛孔圖：多大、一格裡有幾個毛孔 */
const SIZE = 128;
const PORES = 420;
const LINES = 60;

/** 會接起來的亂數，每次開都一樣 */
function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const wrap = (n: number): number => ((n % SIZE) + SIZE) % SIZE;

/** 在 (x, y) 壓一個小坑，超過邊界就從另一邊繼續 */
function dent(
  height: Float32Array,
  [x, y]: readonly [number, number],
  { radius, depth }: { readonly radius: number; readonly depth: number },
): void {
  const reach = Math.ceil(radius * 2);
  for (let dy = -reach; dy <= reach; dy += 1)
    for (let dx = -reach; dx <= reach; dx += 1) {
      const at = wrap(Math.floor(y) + dy) * SIZE + wrap(Math.floor(x) + dx);
      const far = (dx * dx + dy * dy) / (radius * radius);
      height[at] = (height[at] ?? 0) - depth * Math.exp(-far);
    }
}

/** 皮膚的高低：一顆一顆的毛孔，中間有細細的紋路 */
function relief(): Float32Array {
  const roll = dice(77);
  const height = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < PORES; i += 1)
    dent(height, [roll() * SIZE, roll() * SIZE], {
      radius: 1.2 + roll() * 1.3,
      depth: 0.5 + roll() * 0.5,
    });
  for (let i = 0; i < LINES; i += 1) {
    const [x, y, angle] = [roll() * SIZE, roll() * SIZE, roll() * Math.PI];
    for (let k = 0; k < 14; k += 1)
      dent(height, [x + Math.cos(angle) * k, y + Math.sin(angle) * k], {
        radius: 0.9,
        depth: 0.22,
      });
  }
  return height;
}

/** 紅綠是坡度，藍是高低 */
export function porePixels(): Uint8Array<ArrayBuffer> {
  const height = relief();
  const at = (x: number, y: number): number => height[wrap(y) * SIZE + wrap(x)] ?? 0;
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1) {
      const slope = [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
      const [across = 0, down = 0] = slope.map((n) => 127.5 - n * 90);
      pixels.set([across, down, 235 + at(x, y) * 110, 255], (y * SIZE + x) * 4);
    }
  return pixels;
}

let shared: THREE.DataTexture | null = null;

/** 大家共用一張 */
export function pores(): THREE.DataTexture {
  if (shared) return shared;
  shared = new THREE.DataTexture(porePixels(), SIZE, SIZE);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 4;
  shared.needsUpdate = true;
  return shared;
}
