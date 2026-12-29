import * as THREE from 'three';
import type { Seat } from '../rules/types';
import type { Actor } from './cast';
import type { Home } from './home';
import { nearestPerson } from './nearby';
import type { Outdoors } from './outing';
import type { Aim } from './afoot';
import { REACH } from './afoot';
import { propOf } from './props/catalog';
import type { Peek, Tabletop } from './tabletop';
import type { Spot } from './terrain';
import { thingOf } from './things';
import type { Walker } from './walker';

/** 外面看到的家門口，從這裡回家 */
export const GATE = 'gate';
const TAG_HEIGHT = 2.6;
const AHEAD = new THREE.Vector2(0, -0.1);

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  /** 在鏡頭後面，看不到 */
  readonly behind: boolean;
}

/** 畫面上的位置和房間裡的東西互相對照。x 和 y 都是 0 到 1 */
export class Sight {
  /** 在外面的話是哪裡；null 是在家 */
  town: Pick<Outdoors, 'hit' | 'beside'> | null = null;
  /** 現在旁邊有哪些人 */
  actors: readonly Actor[];
  private readonly ray = new THREE.Raycaster();
  /** 飛出去的東西用的 */
  private readonly span = new THREE.Raycaster();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly home: Home,
    private readonly tabletop: Tabletop,
  ) {
    this.actors = home.actors;
  }

  /** 某個人頭頂在畫面上的位置，放名牌和對話泡泡 */
  tagPoint(seat: Seat): ScreenPoint {
    const spot = this.actors.find((actor) => actor.seat === seat)?.whereabouts;
    const point = new THREE.Vector3(spot?.x, (spot?.y ?? 0) + TAG_HEIGHT, spot?.z);
    point.project(this.camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2, behind: point.z > 1 };
  }

  /** 這個畫面位置是什麼 */
  aim(x: number, y: number): Aim | null {
    const solid = this.look(new THREE.Vector2(x * 2 - 1, 1 - y * 2));
    return solid && { part: solid.object.name, x: solid.point.x, z: solid.point.z };
  }

  /** 視線最先碰到桌上的牌；被別的東西擋住就不算 */
  board(x: number, y: number): Peek | null {
    if (this.town) return null;
    const limit = this.look(new THREE.Vector2(x * 2 - 1, 1 - y * 2))?.distance ?? Infinity;
    return this.tabletop.look(this.ray, limit);
  }

  /** 這個零件是哪個家人；不是人就是 null */
  seatOf(part: string): Seat | null {
    return this.actors.find((actor) => actor.name === part)?.seat ?? null;
  }

  /** 摸得到、拿得動、或是人 */
  useful(part: string): boolean {
    if (part === GATE) return true;
    return thingOf(part) !== null || propOf(part) !== null || this.seatOf(part) !== null;
  }

  /** 手摸得到的東西：先看正前方，再看旁邊有沒有人、有沒有車。給走路時的按鈕用 */
  inReach({ at: { x, z }, heading }: Walker): string | null {
    const solid = this.look(AHEAD);
    const away = solid ? Math.hypot(solid.point.x - x, solid.point.z - z) : Infinity;
    if (solid && away < REACH && this.useful(solid.object.name)) return solid.object.name;
    const person = nearestPerson(this.actors, { x, z, yaw: heading + Math.PI });
    return person ?? this.town?.beside({ x, z }) ?? null;
  }

  /** 準心的視線，從你身邊開始算，你背後的東西擋不到 */
  centre(me: Spot): THREE.Ray {
    this.ray.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const { origin, direction } = this.ray.ray;
    const flat = Math.hypot(direction.x, direction.z);
    const ahead = (me.x - origin.x) * direction.x + (me.z - origin.z) * direction.z;
    const skip = flat > 0.1 ? Math.max(0, ahead / (flat * flat)) : 0;
    return new THREE.Ray(origin.clone().addScaledVector(direction, skip), direction.clone());
  }

  /** 兩點之間最先碰到什麼 */
  between(from: THREE.Vector3, to: THREE.Vector3): { part: string; point: THREE.Vector3 } | null {
    const way = to.clone().sub(from);
    this.span.set(from, way.clone().normalize());
    this.span.far = way.length();
    const solid = (this.town ?? this.home).hit(this.span);
    return solid && { part: solid.object.name, point: solid.point };
  }

  private look(point: THREE.Vector2): THREE.Intersection | null {
    this.ray.setFromCamera(point, this.camera);
    return (this.town ?? this.home).hit(this.ray);
  }
}
