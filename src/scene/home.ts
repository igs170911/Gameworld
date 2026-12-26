import * as THREE from 'three';
import envUrl from './assets/env.webp';
import eyesUrl from './assets/eyes.webp';
import floorUrl from './assets/floor.webp';
import furnitureUrl from './assets/furniture.webp';
import peopleUrl from './assets/people.webp';
import shellUrl from './assets/shell.webp';
import tableUrl from './assets/table.webp';
import tileUrl from './assets/tile.webp';
import peopleModel from './assets/people.bin?inline';
import roomModel from './assets/room.bin?inline';
import { bakedMaterial } from './baked';
import type { Atlas, Part } from './bundle';
import { unpack } from './bundle';
import { Actor } from './cast';

const PICTURES = {
  env: envUrl,
  eyes: eyesUrl,
  floor: floorUrl,
  furniture: furnitureUrl,
  people: peopleUrl,
  shell: shellUrl,
  table: tableUrl,
  tile: tileUrl,
} as const;
type PictureName = keyof typeof PICTURES;
type Pictures = Record<PictureName, THREE.Texture>;

/** 三個人：座位、臉朝向的角度（面向玩家是 0） */
const CAST = {
  uncle: { seat: 1, facing: -0.73 },
  grandma: { seat: 2, facing: 0 },
  cousin: { seat: 3, facing: 0.48 },
} as const;
type Who = keyof typeof CAST;
const isWho = (name: string): name is Who => name in CAST;

async function loadPictures(): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const names = Object.keys(PICTURES) as PictureName[];
  const loaded = await Promise.all(names.map((name) => loader.loadAsync(PICTURES[name])));
  const pictures = Object.fromEntries(names.map((name, i) => [name, loaded[i]])) as Pictures;
  for (const texture of loaded) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
  }
  pictures.tile.wrapS = pictures.tile.wrapT = THREE.RepeatWrapping;
  pictures.env.mapping = THREE.EquirectangularReflectionMapping;
  return pictures;
}

/** 表情和轉頭的數字，兩個零件（身體、頭髮）共用同一份 */
function personUniforms(part: Part, actor: Actor): Record<string, THREE.IUniform> {
  const { x, y, z } = new THREE.Vector3().fromArray(part.neck);
  const angle = actor.facing;
  return {
    moods: { value: [0, 0, 0, 0, 0] },
    turn: { value: actor.turn },
    neck: { value: new THREE.Vector3(x, y, z) },
    side: { value: new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)) },
    breath: { value: 0 },
  };
}

interface Skin {
  readonly actor: Actor;
  readonly scale: readonly number[];
  readonly uniforms: Record<string, THREE.IUniform>;
}

/** 阿嬤家：每個零件一個 mesh，用名字找得到，才能一個一個互動 */
export class Home {
  readonly group = new THREE.Group();
  readonly actors: Actor[] = [];
  private readonly things = new Map<string, THREE.Mesh>();
  private readonly skins: Skin[] = [];

  private constructor(parts: readonly Part[], pictures: Pictures) {
    for (const part of parts) this.add(part, pictures);
  }

  static async load(): Promise<Home> {
    const [room, people, pictures] = await Promise.all([
      unpack(roomModel),
      unpack(peopleModel),
      loadPictures(),
    ]);
    return new Home([...room, ...people], pictures);
  }

  thing(name: string): THREE.Mesh {
    const mesh = this.things.get(name);
    if (!mesh) throw new Error(`模型檔少了 ${name}`);
    return mesh;
  }

  /** 眼睛的光線打到什麼；回傳零件名字和打到的點 */
  hit(ray: THREE.Raycaster): THREE.Intersection | null {
    return ray.intersectObject(this.group, true)[0] ?? null;
  }

  update(time: number, dt: number): void {
    for (const actor of this.actors) actor.update(time, dt);
    for (const { actor, scale, uniforms } of this.skins) {
      const { moods, breath } = uniforms;
      if (moods) moods.value = actor.shapes.map((n, i) => n * (scale[i] ?? 0));
      if (breath) breath.value = Math.sin(time * 1.4 + actor.seat * 2) * 0.03;
    }
  }

  private add(part: Part, pictures: Pictures): void {
    const { name, atlas, geometry, veil } = part;
    const surroundings = pictures.env;
    const picture = pictures[atlas satisfies Atlas];
    const tile = atlas === 'floor' ? { tile: pictures.tile } : {};
    const person = isWho(name) ? { person: this.dress(name, part) } : {};
    const material = bakedMaterial({ picture, surroundings, veil, ...tile, ...person });
    // 原點移到零件中心，轉動和縮放才會以自己為中心
    geometry.computeBoundingBox();
    const middle = isWho(name)
      ? new THREE.Vector3()
      : (geometry.boundingBox ?? new THREE.Box3()).getCenter(new THREE.Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(middle);
    mesh.name = name;
    this.group.add(mesh);
    if (!veil) this.things.set(name, mesh);
  }

  private dress(name: Who, part: Part): Record<string, THREE.IUniform> {
    const { seat, facing } = CAST[name];
    let actor = this.actors.find((a) => a.seat === seat);
    if (!actor) {
      actor = new Actor(name, seat, facing, new THREE.Vector3().fromArray(part.neck));
      this.actors.push(actor);
    }
    const uniforms = personUniforms(part, actor);
    this.skins.push({ actor, scale: part.moods, uniforms });
    return uniforms;
  }
}
