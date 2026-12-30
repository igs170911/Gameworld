import * as THREE from 'three';
import type { Dice } from '../../street/dice';
import type { Block, Spot } from '../terrain';
import { within } from '../terrain';
import { Cubes } from './cubes';
import { FLOOR } from './ground';
import { fetchModel } from './model';
import { paint } from './paint';
import { besideRoad } from './road';
import { Smoke } from './smoke';
import { underside } from './underside';
import type { Weather } from './surface';
import file from './assets/stall/stall.glb?inline';
import skin from './assets/stall/stall.webp';

/** 路邊的香腸攤，正面朝馬路。尺寸跟 render/stall/make.py 一樣 */
export const STALL = 'stall';
const PLACE = { ahead: 29.5, aside: 8.3 } as const;
/** 攤子自己的座標：客人站哪、老闆站哪、烤爐、碗公底 */
const SPOTS = {
  customer: [3.4, 10],
  vendor: [1, -9.2],
  coals: [-4, 11.4, 0.2],
  bowl: [6, 9.48, 1.3],
} as const;
/** 擋路的範圍，連旁邊的布條和保麗龍箱 */
const SOLID = { aside: -1.2, halfX: 14.4, halfZ: 4.6, top: 22 } as const;
/** 站在攤子前面多近能買 */
const COUNTER = 12;
/** 多近聽得到滋滋聲 */
const EARSHOT = 75;
/** 看骰子的時候，眼睛在哪、看哪裡 */
const LEAN = { eye: [6, 15.4, 6.2], look: [6, 8.7, 1.6] } as const;

/** 攤子自己的 x、z 換成街上的位置 */
function out([x, z]: readonly [number, number]): Spot & { readonly heading: number } {
  const { x: left, z: back, along } = besideRoad(PLACE.ahead, PLACE.aside);
  const heading = along + Math.PI / 2;
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  return { x: left + x * cos + z * sin, z: back - x * sin + z * cos, heading };
}

/** 老闆站的地方，面向客人 */
export const vendorPost = (): ReturnType<typeof out> => out(SPOTS.vendor);

/** 地圖上可以直接過來的地方，站好就面對攤子 */
export function stallPlace(): Spot & { readonly name: string; readonly heading: number } {
  const { x, z, heading } = out([SPOTS.customer[0], SPOTS.customer[1] + 9]);
  return { name: '香腸攤', x, z, heading: heading + Math.PI };
}

export function atStall({ x, z }: Spot): boolean {
  const spot = out(SPOTS.customer);
  return Math.hypot(x - spot.x, z - spot.z) < COUNTER;
}

/** 擋住人和鏡頭的方塊 */
export function stallBlock(): Block {
  const { x, z, heading } = out([SOLID.aside, 0]);
  const { halfX, halfZ, top } = SOLID;
  return { x, z, halfX, halfZ, turn: -heading, top: FLOOR + top };
}

/** 攤子的四個角外面一點，走過去不會碰到 */
const CORNERS = [
  [16.5, -8],
  [16.5, 8],
  [-19, -8],
  [-19, 8],
] as const;
/** 直直走過去會不會撞到攤子：沿路每一小段看一次 */
function blocked(from: Spot, to: Spot): boolean {
  const block = stallBlock();
  return Array.from({ length: 24 }, (_, i) => i / 23).some((share) => {
    const spot = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
    const [along, across] = within(block, spot);
    return Math.abs(along) < block.halfX + 1.5 && Math.abs(across) < block.halfZ + 1.5;
  });
}

/** 從這裡走到 goal，下一步先往哪裡走才不會撞到攤子 */
export function aroundStall(from: Spot, goal: Spot): Spot {
  if (!blocked(from, goal)) return goal;
  const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
  const ways = CORNERS.map(out)
    .filter((corner) => far(from, corner) > 1 && !blocked(from, corner))
    .map((corner) => {
      const more = blocked(corner, goal) ? 20 : 0;
      return { corner, cost: far(from, corner) + far(corner, goal) + more };
    });
  return ways.sort((a, b) => a.cost - b.cost)[0]?.corner ?? goal;
}

/** 香腸攤：車子、煙、碗裡的骰子 */
export class Stall {
  readonly group = new THREE.Group();
  readonly block = stallBlock();
  /** 看不見的方塊，點到就是要買 */
  readonly target: THREE.Mesh;
  private readonly smoke: Smoke;
  private readonly cubes: Cubes;

  private constructor(body: THREE.Mesh, weather: Weather) {
    const { x, z, heading } = out([0, 0]);
    this.group.position.set(x, FLOOR, z);
    this.group.rotation.y = heading;
    this.smoke = new Smoke(weather);
    this.cubes = new Cubes(weather);
    this.smoke.mesh.position.set(...SPOTS.coals);
    this.cubes.group.position.set(...SPOTS.bowl);
    const shape = new THREE.BoxGeometry(18, 13, 8).translate(0, 6.5, 0);
    this.target = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ visible: false }));
    this.target.name = STALL;
    this.group.add(body, underside(4.2, 8.6), this.smoke.mesh, this.cubes.group, this.target);
    this.group.updateMatrixWorld();
  }

  static async open(weather: Weather): Promise<Stall> {
    const { geometry, picture } = await fetchModel(file, skin);
    const body = new THREE.Mesh(geometry, paint(weather, picture));
    body.castShadow = true;
    return new Stall(body, weather);
  }

  /** 彎下腰看碗裡：眼睛在哪、看哪裡 */
  get view(): { readonly eye: THREE.Vector3; readonly look: THREE.Vector3 } {
    const [eye, look] = [new THREE.Vector3(...LEAN.eye), new THREE.Vector3(...LEAN.look)];
    return { eye: this.group.localToWorld(eye), look: this.group.localToWorld(look) };
  }

  /** 擲骰子時站好，面對碗公 */
  get counter(): { readonly stand: Spot; readonly bowl: Spot } {
    return { stand: out([5.2, 9]), bowl: out([SPOTS.bowl[0], SPOTS.bowl[2]]) };
  }

  near({ x, z }: Spot): boolean {
    const { position } = this.group;
    return Math.hypot(x - position.x, z - position.z) < EARSHOT;
  }

  roll(dice: Dice, done: () => void): void {
    this.cubes.roll(dice, done);
  }

  update(dt: number): void {
    this.smoke.update(dt);
    this.cubes.update(dt);
  }
}
