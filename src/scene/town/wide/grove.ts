import * as THREE from 'three';
import type { Spot } from '../../terrain';
import { FLOOR } from '../ground';
import type { Piece } from '../piece';
import { shapeOf } from '../piece';
import type { Pictures } from '../pictures';
import type { Weather } from '../surface';
import { pictureOf, surface } from '../surface';
import { Close } from './close';
import { distant } from './thicket';

/** 多近的樹要畫整棵，再遠只畫一張圖 */
const NEAR = 480;
/** 走多遠重新挑一次 */
const EACH = 50;
/** 每一種最多同時畫幾棵 */
const MOST = 260;

export interface Tree extends Spot {
  readonly kind: number;
  readonly size: number;
}

interface Head {
  readonly pieces: readonly (Piece & { readonly kind: number; readonly tall?: number })[];
  readonly count: number;
  readonly spots: number;
  readonly sorts: number;
}

/** 位置是兩個位元組的整數：先全部低位、再全部高位 */
function treesOf({ count, spots, sorts }: Head, body: ArrayBuffer): Tree[] {
  const low = new Uint8Array(body, spots, count * 2);
  const high = new Int8Array(body, spots + count * 2, count * 2);
  const sort = new Uint8Array(body, sorts, count * 2);
  const read = (i: number): number => (high[i] ?? 0) * 256 + (low[i] ?? 0);
  return Array.from({ length: count }, (_, i) => ({
    x: read(i),
    z: read(count + i),
    kind: sort[i] ?? 0,
    size: (sort[count + i] ?? 0) / 100,
  }));
}

/** 全鎮的樹：近的一棵一棵，遠的一張一張 */
export class Grove {
  readonly group = new THREE.Group();
  /** 會擋路的樹幹 */
  readonly trees: Close<Tree>;
  private readonly close: readonly (readonly [number, THREE.InstancedMesh])[];
  private readonly eye = { value: new THREE.Vector2(1e6, 1e6) };
  private last: Spot = { x: 1e6, z: 1e6 };

  constructor(
    { head, body }: { readonly head: unknown; readonly body: ArrayBuffer },
    pictures: Pictures,
    weather: Weather,
  ) {
    // 檔案跟程式一起打包，格式一定對得上
    const plan = head as Head;
    const trees = treesOf(plan, body);
    this.trees = new Close(trees);
    this.close = plan.pieces.map((piece) => {
      const material = surface(piece, pictures.get(pictureOf(piece.name)) ?? null, weather);
      const mesh = new THREE.InstancedMesh(shapeOf(piece, body), material, MOST);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return [piece.kind, mesh] as const;
    });
    const talls = plan.pieces.flatMap(({ tall }) => (tall === undefined ? [] : [tall]));
    const picture = pictures.get('grove') ?? null;
    const far = distant({ trees, talls, picture, weather, eye: this.eye, near: NEAR });
    this.group.add(far, ...this.close.map(([, mesh]) => mesh));
  }

  update(at: Spot): void {
    if (Math.hypot(at.x - this.last.x, at.z - this.last.z) < EACH) return;
    this.last = at;
    this.eye.value.set(at.x, at.z);
    const near = this.trees.around(at, NEAR);
    for (const [kind, mesh] of this.close) {
      const mine = near.filter((tree) => tree.kind === kind).slice(0, MOST);
      mine.forEach((tree, i) => {
        mesh.setMatrixAt(i, placed(tree));
      });
      mesh.count = mine.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** 每棵轉的方向不一樣；用位置算，每次來都一樣 */
function placed({ x, z, size }: Tree): THREE.Matrix4 {
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, (x * 7 + z * 3) % (Math.PI * 2));
  const scale = new THREE.Vector3(size, size, size);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, FLOOR, z), turn, scale);
}
