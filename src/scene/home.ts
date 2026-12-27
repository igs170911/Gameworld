import * as THREE from 'three';
import type { Look } from './baked';
import { bakedMaterial } from './baked';
import type { Atlas, Part } from './bundle';
import { unpack } from './bundle';
import type { Seat } from '../rules/types';
import type { Who } from './cast';
import { Actor } from './cast';
import { hangOutlook } from './outlook';
import type { MapName, PictureName, Place } from './places';
import { fetchMap } from './places';
import { split } from './props/pieces';

type Pictures = Readonly<Record<PictureName, THREE.Texture>>;

/** 三個人：座位、臉朝向的角度（面向玩家是 0） */
const CAST = {
  uncle: { seat: 1, facing: -0.73 },
  grandma: { seat: 2, facing: 0 },
  cousin: { seat: 3, facing: 0.48 },
} as const satisfies Record<Who, { seat: Seat; facing: number }>;
const isWho = (name: string): name is Who => name in CAST;

async function loadPictures(place: Place): Promise<Pictures> {
  const loader = new THREE.TextureLoader();
  const names = Object.keys(place.pictures) as PictureName[];
  const loaded = await Promise.all(names.map((name) => loader.loadAsync(place.pictures[name])));
  const pictures = Object.fromEntries(names.map((name, i) => [name, loaded[i]])) as Pictures;
  for (const texture of loaded) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
  }
  for (const texture of [pictures.tile, pictures.grain])
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  pictures.grain.colorSpace = THREE.NoColorSpace;
  pictures.env.mapping = THREE.EquirectangularReflectionMapping;
  return pictures;
}

/** 哪張圖集要疊什麼：地板鋪磨石子，牆面走近時補細紋，頭髮和葉子有鏤空 */
function extrasOf(atlas: Atlas, pictures: Pictures): Partial<Look> {
  if (atlas === 'floor') return { tile: pictures.tile };
  if (atlas === 'shell') return { grain: pictures.grain };
  return atlas === 'wig' || atlas === 'leaf' ? { cutout: atlas } : {};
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

/** 做在同一個模型裡、但要能分開拿的東西；數字是離多近算同一件，抱枕疊著所以是負的 */
const SETS: ReadonlyMap<string, number> = new Map([
  ['stools', 0.35],
  ['vases', 0.35],
  ['candles', 0.35],
  ['offering', 0.35],
  ['frames', 0.03],
  ['pillow', -0.6],
]);

/** 拆開以後照順序編號：vases1、vases2 */
function separate(part: Part): Part[] {
  const near = SETS.get(part.name);
  if (near === undefined) return [part];
  return split(part.geometry, near).map((geometry, i) => {
    return { ...part, geometry, name: `${part.name}${i + 1}` };
  });
}

/** 零件的中心；人不移動，留在原點 */
function middleOf({ name, geometry }: Part): THREE.Vector3 {
  const middle = new THREE.Vector3();
  geometry.computeBoundingBox();
  return isWho(name) ? middle : (geometry.boundingBox?.getCenter(middle) ?? middle);
}

/** 藏起來的東西不算；零件藏起來，裝在上面的也算藏起來 */
function isShown(object: THREE.Object3D): boolean {
  return object.visible && (object.parent === null || isShown(object.parent));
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

  private constructor(
    parts: readonly Part[],
    private readonly pictures: Pictures,
  ) {
    // 扇葉要繞著馬達轉，不是繞著三片葉子的中間轉
    const cage = parts.find(({ name }) => name === 'cage');
    const axle = cage && middleOf(cage);
    for (const part of parts.flatMap(separate))
      this.add(part, part.name === 'blades' ? axle : middleOf(part));
    hangOutlook(this.thing('alley'), pictures.market, Math.PI);
    hangOutlook(this.thing('outside'), pictures.night, 0);
  }

  static async load(map: MapName): Promise<Home> {
    const place = await fetchMap(map);
    const [pictures, ...models] = await Promise.all([
      loadPictures(place),
      ...place.models.map((model) => unpack(model)),
    ]);
    return new Home(models.flat(), pictures);
  }

  /** 還沒貼到模型上的原圖，給電視用 */
  picture(name: PictureName): CanvasImageSource {
    return this.pictures[name].image as HTMLImageElement;
  }

  thing(name: string): THREE.Mesh {
    const mesh = this.things.get(name);
    if (!mesh) throw new Error(`模型檔少了 ${name}`);
    return mesh;
  }

  /** 眼睛的光線打到什麼；回傳零件名字和打到的點 */
  hit(ray: THREE.Raycaster): THREE.Intersection | null {
    const seen = ray.intersectObject(this.group, true);
    return seen.find(({ object }) => isShown(object)) ?? null;
  }

  update(time: number, dt: number): void {
    for (const actor of this.actors) actor.update(time, dt);
    for (const { actor, scale, uniforms } of this.skins) {
      const { moods, breath } = uniforms;
      if (moods) moods.value = actor.shapes.map((n, i) => n * (scale[i] ?? 0));
      if (breath) breath.value = Math.sin(time * 1.4 + actor.seat * 2) * 0.03;
    }
  }

  private add(part: Part, middle = new THREE.Vector3()): void {
    const { pictures } = this;
    const { name, atlas, geometry, veil } = part;
    const surroundings = pictures.env;
    const picture = pictures[atlas satisfies Atlas];
    const person = isWho(name) ? { person: this.dress(name, part) } : {};
    const material = bakedMaterial({
      picture,
      surroundings,
      veil,
      ...extrasOf(atlas, pictures),
      ...person,
    });
    // 原點移到零件中心，轉動和縮放才會以自己為中心
    geometry.translate(-middle.x, -middle.y, -middle.z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(middle);
    mesh.name = name;
    const pot = atlas === 'leaf' ? this.things.get(name) : undefined;
    if (pot) {
      // 葉子長在花盆上，跟著一起晃
      mesh.position.sub(pot.position);
      pot.add(mesh);
      return;
    }
    this.group.add(mesh);
    if (isWho(name)) this.actors.find((actor) => actor.name === name)?.bodies.push(mesh);
    if (!veil && atlas !== 'wig') this.things.set(name, mesh);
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
