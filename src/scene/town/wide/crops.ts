import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Spot } from '../../terrain';
import { FLOOR } from '../ground';
import type { Pictures } from '../pictures';
import type { Weather } from '../surface';
import { surface } from '../surface';
import type { Land, Survey } from './survey';
import { landAt } from './survey';

/** 葉子圖集裡的三種草；[左, 下, 右, 上]，跟 render/street/leaf.json 一樣 */
const SPRITES = {
  sward: [0.69, 0.507, 0.9955, 0.6805],
  clump: [0.69, 0.6925, 0.935, 0.995],
  bush: [0.4395, 0.6145, 0.6855, 0.996],
} as const;
type Sprite = keyof typeof SPRITES;

interface Crop {
  readonly sprite: Sprite;
  readonly high: number;
  readonly wide: number;
  readonly tint: readonly [number, number, number];
  /** 每一格有多少機會長 */
  readonly thick: number;
}

/** 每種地長什麼 */
const CROPS: Partial<Record<Land, Crop>> = {
  young: { sprite: 'sward', high: 4.5, wide: 14, tint: [0.66, 0.86, 0.44], thick: 1 },
  ripe: { sprite: 'sward', high: 8, wide: 14, tint: [1.35, 1, 0.48], thick: 1 },
  stubble: { sprite: 'clump', high: 2.6, wide: 6, tint: [1.25, 0.95, 0.55], thick: 0.45 },
  veg: { sprite: 'bush', high: 5, wide: 6.5, tint: [0.8, 1.05, 0.6], thick: 0.7 },
  weeds: { sprite: 'clump', high: 4.5, wide: 10, tint: [0.8, 0.8, 0.52], thick: 0.75 },
  wood: { sprite: 'clump', high: 6, wide: 9, tint: [0.5, 0.62, 0.4], thick: 0.35 },
  bare: { sprite: 'clump', high: 3.4, wide: 6, tint: [0.9, 0.85, 0.6], thick: 0.16 },
  flood: { sprite: 'clump', high: 3, wide: 4, tint: [0.7, 1, 0.45], thick: 0.3 },
};
/** 幾單位一叢、長到多遠、走多遠重新種 */
const STEP = 11;
const REACH = 330;
const EACH = 40;
const MOST = 3200;
/** 離路、離院子至少多遠 */
const ASIDE = 22;

/** 用位置算的亂數，每次來草都長在同一個地方 */
const luck = (x: number, z: number, salt: number): number => {
  const wave = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return wave - Math.floor(wave);
};

/** 兩片交叉立著，從哪邊看都不會變成一條線 */
function clump(picture: readonly number[]): THREE.BufferGeometry {
  return mergeGeometries([card(picture), card(picture).rotateY(Math.PI / 2)]);
}

function card([left = 0, low = 0, right = 0, high = 0]: readonly number[]): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < 4; i++)
    uv.setXY(i, left + uv.getX(i) * (right - left), low + uv.getY(i) * (high - low));
  // 顏色存的是開根號的亮度；最後一個是會搖多少，底下不動
  const tint = [178, 178, 178, 60, 178, 178, 178, 60, 120, 120, 120, 0, 120, 120, 120, 0];
  geometry.setAttribute('tint', new THREE.BufferAttribute(Uint8Array.from(tint), 4, true));
  return geometry;
}

/** 田裡的稻子、菜、路邊的雜草：只長在你身邊 */
export class Crops {
  readonly group = new THREE.Group();
  private readonly beds: Readonly<Record<Sprite, THREE.InstancedMesh>>;
  private last: Spot = { x: 1e6, z: 1e6 };

  constructor(
    private readonly survey: Survey,
    pictures: Pictures,
    weather: Weather,
  ) {
    const material = surface({ name: 'leaf', repeat: 1 }, pictures.get('leaf') ?? null, weather);
    const bed = (sprite: Sprite): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(clump(SPRITES[sprite]), material, MOST);
      mesh.setColorAt(0, new THREE.Color());
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.beds = { sward: bed('sward'), clump: bed('clump'), bush: bed('bush') };
  }

  update(at: Spot): void {
    if (Math.hypot(at.x - this.last.x, at.z - this.last.z) < EACH) return;
    this.last = at;
    const beds = Object.values(this.beds);
    for (const bed of beds) bed.count = 0;
    const first = (centre: number): number => Math.ceil((centre - REACH) / STEP) * STEP;
    for (let x = first(at.x); x < at.x + REACH; x += STEP)
      for (let z = first(at.z); z < at.z + REACH; z += STEP) this.sow({ x, z }, at);
    for (const bed of beds) {
      bed.instanceMatrix.needsUpdate = true;
      if (bed.instanceColor) bed.instanceColor.needsUpdate = true;
    }
  }

  private roomy({ x, z }: Spot): boolean {
    const sides = [
      { x: x + ASIDE, z },
      { x: x - ASIDE, z },
      { x, z: z + ASIDE },
      { x, z: z - ASIDE },
    ];
    return sides.every((spot) => CROPS[landAt(this.survey, spot)] !== undefined);
  }

  private sow(grid: Spot, at: Spot): void {
    const { x, z } = {
      x: grid.x + (luck(grid.x, grid.z, 1) - 0.5) * STEP * 0.8,
      z: grid.z + (luck(grid.x, grid.z, 2) - 0.5) * STEP * 0.8,
    };
    const away = Math.hypot(x - at.x, z - at.z);
    if (away > REACH) return;
    const kind = landAt(this.survey, { x, z });
    const crop = CROPS[kind];
    // 旁邊就是路的不種，才不會長到路上
    if (!crop || !this.roomy({ x, z }) || luck(grid.x, grid.z, 3) > crop.thick) return;
    const bed = this.beds[crop.sprite];
    if (bed.count >= MOST) return;
    // 越遠越矮，才不會突然冒出來
    const fade = Math.min(1, (REACH - away) / 90) * (0.75 + 0.5 * luck(grid.x, grid.z, 4));
    const turn = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, luck(grid.x, grid.z, 5) * Math.PI, 0),
    );
    const size = new THREE.Vector3(crop.wide * fade, crop.high * fade, crop.wide * fade);
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, FLOOR - 0.2, z), turn, size);
    bed.setMatrixAt(bed.count, matrix);
    const shade = 0.85 + 0.3 * luck(grid.x, grid.z, 6);
    const [r, g, b] = crop.tint;
    bed.setColorAt(bed.count, new THREE.Color(r * shade, g * shade, b * shade));
    bed.count++;
  }
}
