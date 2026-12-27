import type * as THREE from 'three';
import type { CameraRig } from './cameraRig';
import type { Presence } from './presence';
import type { Sight } from './sight';
import type { Spot, Terrain } from './terrain';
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
  hit(ray: THREE.Raycaster): THREE.Intersection | null;
  update(time: number, at: Spot): void;
}

interface Parts {
  readonly scene: THREE.Scene;
  readonly rig: CameraRig;
  readonly me: Presence;
  readonly sight: Sight;
  /** 屋裡的燈、家具和人，出門就不畫 */
  readonly indoors: readonly THREE.Object3D[];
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

  /** 先把外面下載好，還沒走出去 */
  async prepare(): Promise<void> {
    if (this.town) return;
    const { openTown } = await import('./town/town');
    this.town = await openTown();
  }

  leaveHome(): void {
    const { town } = this;
    if (!town || this.out) return;
    this.home = here();
    this.swap(town);
    this.stand(town.doorstep, SIGHT.town);
  }

  /** 走回客廳；back 是人要站在門口，不然就直接回座位 */
  comeHome(back = true): void {
    if (!this.home) return;
    arrive(this.home);
    this.home = null;
    this.swap(null);
    if (back) this.stand(INSIDE, SIGHT.home);
    else this.parts.rig.see(SIGHT.home);
  }

  update(time: number): void {
    if (this.out) this.town?.update(time, this.parts.me.at);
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
    me.light(town?.surroundings ?? null);
  }

  private stand({ x, z, heading }: Stand, far: number): void {
    this.parts.rig.see(far);
    this.parts.rig.arrive({ x, z }, heading);
  }
}
