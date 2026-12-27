import type * as THREE from 'three';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import type { Presence } from './presence';
import type { Sight } from './sight';
import type { Seating } from './rider';
import type { Fracas, Scuffle } from './scuffle';
import type { Spot, Terrain } from './terrain';
import type { Touch } from './things';
import { arrive, here } from './terrain';

/** 站在哪、面向哪裡 */
interface Stand extends Spot {
  readonly heading: number;
}

/** 門外的一個地方。走出去才下載 */
export interface Outdoors {
  readonly group: THREE.Group;
  readonly ground: Terrain;
  /** 剛走出門站在哪 */
  readonly doorstep: Stand;
  readonly haze: THREE.Fog;
  /** 天空的光，照在人身上 */
  readonly surroundings: THREE.Texture;
  /** 太陽，畫質不夠時不算影子 */
  readonly sun: THREE.Light;
  /** 路人，和路邊能動的東西 */
  readonly scuffle: Scuffle;
  hit(ray: THREE.Raycaster): THREE.Intersection | null;
  touch(part: string): Touch | null;
  /** 站在這裡，手邊有哪台車 */
  beside(at: Spot): string | null;
  /** 騎這台車；null 是下車 */
  ride(part: string | null): Seating | null;
  update(time: number, dt: number): void;
}

interface Parts {
  readonly scene: THREE.Scene;
  readonly rig: CameraRig;
  readonly me: Presence;
  readonly sight: Sight;
  readonly family: readonly Actor[];
  /** 屋裡的燈、家具和人，出門就不畫 */
  readonly indoors: readonly THREE.Object3D[];
  readonly onFracas: (what: Fracas) => void;
  readonly onSun: (sun: THREE.Light) => void;
}

/** 客廳大門裡面 */
const INSIDE: Stand = { x: 5.5, z: 17.5, heading: Math.PI };
/** 屋裡、屋外看得到多遠 */
const SIGHT = { home: 70, town: 9000 } as const;

/** 出門和回家：換一張地圖，屋裡的東西先收起來 */
export class Outing {
  private town: Outdoors | null = null;
  private home: Terrain | null = null;

  constructor(private readonly parts: Parts) {}

  get out(): boolean {
    return this.home !== null;
  }

  /** 外面的人；在家就沒有 */
  get scuffle(): Scuffle | null {
    return this.out ? (this.town?.scuffle ?? null) : null;
  }

  /** 先把外面下載好，還沒走出去 */
  async prepare(): Promise<void> {
    if (this.town) return;
    const { openTown } = await import('./town/town');
    this.town = await openTown(this.parts.me);
    this.town.scuffle.onFracas = this.parts.onFracas;
    this.parts.onSun(this.town.sun);
  }

  leaveHome(): void {
    const { town } = this;
    if (!town || this.out) return;
    this.home = here();
    this.swap(town);
    this.stand(town.doorstep, SIGHT.town);
  }

  /** 走回客廳，站在門口；要直接坐回位子的話，鏡頭也從這裡移過去 */
  comeHome(): void {
    if (!this.home) return;
    this.ride(null);
    arrive(this.home);
    this.home = null;
    this.swap(null);
    this.stand(INSIDE, SIGHT.home);
  }

  /** 摸外面的東西 */
  touch(part: string): Touch | null {
    return this.town?.touch(part) ?? null;
  }

  /** 騎上去；null 是下來 */
  ride(part: string | null): void {
    this.parts.me.ride(this.town?.ride(part) ?? null);
  }

  update(time: number, dt: number): void {
    if (this.out) this.town?.update(time, dt);
  }

  private swap(town: Outdoors | null): void {
    const { scene, indoors, sight, me } = this.parts;
    for (const object of indoors) object.visible = town === null;
    if (this.town) this.town.group.visible = town !== null;
    if (town) {
      arrive(town.ground);
      scene.add(town.group);
    }
    scene.fog = town?.haze ?? null;
    sight.town = town;
    sight.actors = town?.scuffle.actors ?? this.parts.family;
    me.light(town?.surroundings ?? null);
  }

  private stand({ x, z, heading }: Stand, far: number): void {
    this.parts.rig.see(far);
    this.parts.rig.arrive({ x, z }, heading);
  }
}
