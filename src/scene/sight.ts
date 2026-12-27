import * as THREE from 'three';
import type { Seat } from '../rules/types';
import type { Home } from './home';
import { nearestPerson } from './nearby';
import type { Aim } from './presence';
import { REACH } from './presence';
import { propOf } from './props/catalog';
import type { Peek, Tabletop } from './tabletop';
import { thingOf } from './things';
import type { Walker } from './walker';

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
  private readonly ray = new THREE.Raycaster();

  constructor(
    private readonly camera: THREE.Camera,
    private readonly home: Home,
    private readonly tabletop: Tabletop,
  ) {}

  /** 某個人頭頂在畫面上的位置，放名牌和對話泡泡 */
  tagPoint(seat: Seat): ScreenPoint {
    const spot = this.home.actors.find((actor) => actor.seat === seat)?.whereabouts;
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
    const limit = this.look(new THREE.Vector2(x * 2 - 1, 1 - y * 2))?.distance ?? Infinity;
    return this.tabletop.look(this.ray, limit);
  }

  /** 這個零件是哪個家人；不是人就是 null */
  seatOf(part: string): Seat | null {
    return this.home.actors.find((actor) => actor.name === part)?.seat ?? null;
  }

  /** 摸得到、拿得動、或是人 */
  useful(part: string): boolean {
    return thingOf(part) !== null || propOf(part) !== null || this.seatOf(part) !== null;
  }

  /** 手摸得到的東西：先看正前方，再看旁邊有沒有人。給走路時的按鈕用 */
  inReach({ at: { x, z }, heading }: Walker): string | null {
    const solid = this.look(AHEAD);
    const away = solid ? Math.hypot(solid.point.x - x, solid.point.z - z) : Infinity;
    if (solid && away < REACH && this.useful(solid.object.name)) return solid.object.name;
    return nearestPerson(this.home.actors, { x, z, yaw: heading + Math.PI });
  }

  private look(point: THREE.Vector2): THREE.Intersection | null {
    this.ray.setFromCamera(point, this.camera);
    return this.home.hit(this.ray);
  }
}
