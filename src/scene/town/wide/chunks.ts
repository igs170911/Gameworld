import * as THREE from 'three';
import { open } from '../../packed';
import type { Spot } from '../../terrain';
import type { Piece } from '../piece';
import { shapeOf } from '../piece';
import type { Pictures } from '../pictures';
import type { Weather } from '../surface';
import { pictureOf, surface } from '../surface';

/** 每一格一個檔案，走近才下載。g 開頭是地面（大格），c 開頭是房子、電線桿（小格） */
const FILES = import.meta.glob<string>('../assets/cells/*.bin', {
  import: 'default',
  query: '?inline',
});

/** 一格幾公尺、多近要載、多遠就丟掉（單位跟場景一樣，十分之一公尺） */
const SORTS = {
  g: { metres: 500, load: 6500, drop: 9000 },
  c: { metres: 250, load: 1900, drop: 3200 },
} as const;
/** 走多遠才重新看一次要載什麼 */
const EACH = 60;
/** 家門口在場景裡的位置 */
const HOME = 2000;

type Sort = keyof typeof SORTS;

interface Chunk {
  readonly name: string;
  readonly sort: Sort;
  readonly low: Spot;
  readonly high: Spot;
  readonly file: () => Promise<string>;
  group: THREE.Group | null;
}

function chunkOf([path, file]: [string, () => Promise<string>]): Chunk[] {
  const [, sort, column, row] = /([cg])(-?\d+)_(-?\d+)\.bin$/u.exec(path) ?? [];
  if (sort !== 'c' && sort !== 'g') return [];
  const size = SORTS[sort].metres * 10;
  const [x, z] = [Number(column) * size + HOME, -(Number(row) + 1) * size];
  const name = `${sort}${column ?? ''}_${row ?? ''}`;
  return [{ name, sort, low: { x, z }, high: { x: x + size, z: z + size }, file, group: null }];
}

/** 離這一格的邊多遠；在裡面是 0 */
function gapTo({ low, high }: Pick<Chunk, 'low' | 'high'>, { x, z }: Spot): number {
  return Math.hypot(Math.max(low.x - x, 0, x - high.x), Math.max(low.z - z, 0, z - high.z));
}

function fileOf(name: string): Promise<string> {
  const load = FILES[`../assets/cells/${name}.bin`];
  if (!load) throw new Error(`小鎮少了 ${name}`);
  return load();
}

/** 整個小鎮只有一份的檔案：遠的房子、樹 */
export const openWhole = async (name: string): ReturnType<typeof open> => open(await fileOf(name));

/** 小鎮切成一塊一塊，走近才下載，走遠就丟掉 */
export class Chunks {
  readonly group = new THREE.Group();
  private readonly all = Object.entries(FILES).flatMap(chunkOf);
  /** 遠的房子只有外殼，走近換成真的 */
  private readonly shells = new Map<string, THREE.Group>();
  private last: Spot | null = null;
  private busy: Promise<void> | null = null;

  constructor(
    private readonly pictures: Pictures,
    private readonly weather: Weather,
  ) {}

  /** 遠遠看得到的房子外殼 */
  async shell(): Promise<void> {
    const { head, body } = await openWhole('far');
    // 檔案跟程式一起打包，格式一定對得上
    for (const piece of head as Piece[]) {
      const name = `c${(piece.cell ?? []).join('_')}`;
      const group = this.shells.get(name) ?? new THREE.Group();
      group.add(this.mesh(piece, body));
      this.shells.set(name, group);
      this.group.add(group);
    }
  }

  /** 這附近的都載好；瞬間移動之前先叫這個 */
  async ready(at: Spot): Promise<void> {
    await this.busy;
    for (const chunk of this.missing(at)) await this.fetch(chunk);
  }

  update(at: Spot): void {
    const moved = this.last ? Math.hypot(at.x - this.last.x, at.z - this.last.z) : Infinity;
    if (this.busy || moved < EACH) return;
    for (const chunk of this.all) if (gapTo(chunk, at) > SORTS[chunk.sort].drop) this.drop(chunk);
    const [next] = this.missing(at);
    if (!next) {
      this.last = at;
      return;
    }
    // 一次載一塊，畫面才不會頓；網路斷了就等一下再試
    this.busy = this.fetch(next)
      .catch(() => {
        this.last = at;
      })
      .finally(() => {
        this.busy = null;
      });
  }

  private missing(at: Spot): Chunk[] {
    return this.all
      .filter((chunk) => !chunk.group && gapTo(chunk, at) < SORTS[chunk.sort].load)
      .sort((a, b) => gapTo(a, at) - gapTo(b, at));
  }

  private async fetch(chunk: Chunk): Promise<void> {
    if (chunk.group) return;
    const { head, body } = await open(await chunk.file());
    chunk.group = new THREE.Group();
    for (const piece of head as Piece[]) chunk.group.add(this.mesh(piece, body));
    this.group.add(chunk.group);
    const shell = this.shells.get(chunk.name);
    if (shell) shell.visible = false;
  }

  private drop(chunk: Chunk): void {
    if (!chunk.group) return;
    this.group.remove(chunk.group);
    for (const child of chunk.group.children)
      if (child instanceof THREE.Mesh) (child.geometry as THREE.BufferGeometry).dispose();
    chunk.group = null;
    const shell = this.shells.get(chunk.name);
    if (shell) shell.visible = true;
  }

  private readonly materials = new Map<string, THREE.ShaderMaterial>();

  /** 同一種材料、同樣的重複次數，共用一份 */
  private material(piece: Piece): THREE.ShaderMaterial {
    const key = `${piece.name} ${piece.repeat}`;
    const old = this.materials.get(key);
    if (old) return old;
    const picture = this.pictures.get(pictureOf(piece.name)) ?? null;
    const made = surface(piece, picture, this.weather);
    this.materials.set(key, made);
    return made;
  }

  private mesh(piece: Piece, body: ArrayBuffer): THREE.Mesh {
    const material = this.material(piece);
    const mesh = new THREE.Mesh(shapeOf(piece, body), material);
    mesh.receiveShadow = material.lights;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}
