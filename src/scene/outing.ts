import type * as THREE from 'three';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import type { Presence } from './presence';
import type { Sight } from './sight';
import type { Seating } from './rider';
import type { Fracas } from './fracas';
import type { Scuffle } from './scuffle';
import type { Spot, Terrain } from './terrain';
import type { Touch } from './things';
import type { View } from './lean';
import type { Dice } from '../street/dice';
import { dim } from './people/flesh';
import { arrive, here } from './terrain';

/** 站在哪、面向哪裡 */
export interface Stand extends Spot {
  readonly heading: number;
}

/** 小地圖：一格一格是什麼地 */
export interface Chart {
  readonly size: number;
  readonly step: number;
  readonly left: number;
  readonly back: number;
  readonly land: Uint8Array;
  readonly places: readonly (Stand & { readonly name: string })[];
}

/** 路邊攤：碗裡的骰子，和怎麼靠過去看 */
export interface Counter {
  readonly view: View;
  /** 聽得到烤香腸的聲音 */
  near(at: Spot): boolean;
  /** 站哪裡、面對哪裡 */
  readonly counter: { readonly stand: Spot; readonly bowl: Spot };
  roll(dice: Dice, done: () => void): void;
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
  /** 香腸攤 */
  readonly stall: Counter;
  hit(ray: THREE.Raycaster): THREE.Intersection | null;
  touch(part: string): Touch | null;
  /** 整個小鎮的平面圖，和可以直接過去的地方 */
  readonly chart: Chart;
  /** 把那附近先載好 */
  ready(at: Spot): Promise<void>;
  /** 站在這裡，手邊有哪台車 */
  beside(at: Spot): string | null;
  /** 騎這台車；null 是下車 */
  ride(part: string | null): Seating | null;
  /** 車上有人就先把他拉下來，坐進去了再通知 */
  hijack(part: string, done: () => void): boolean;
  update(time: number, dt: number): void;
  /** 換天氣：晴天，或下雨的傍晚 */
  rain(rainy: boolean): void;
  /** 有自己的畫法就畫，回 true */
  draw(...frame: Frame): boolean;
}

/** 最後一個是這台裝置跑不跑得動倒影 */
type Frame = readonly [THREE.WebGLRenderer, THREE.Scene, THREE.PerspectiveCamera, boolean];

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
  private rainy = false;

  constructor(private readonly parts: Parts) {}

  get out(): boolean {
    return this.home !== null;
  }

  /** 在外面，而且是下雨的傍晚 */
  get gloomy(): boolean {
    return this.out && this.rainy;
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
    this.town.rain(this.rainy);
  }

  /** 外面的天氣 */
  rain(rainy: boolean): void {
    this.rainy = rainy;
    this.town?.rain(rainy);
    this.adapt();
  }

  /** 畫一格；外面有自己的畫法就用那個 */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, rich: boolean): void {
    const { scene } = this.parts;
    if (this.out && this.town?.draw(renderer, scene, camera, rich)) return;
    renderer.render(scene, camera);
  }

  leaveHome(): void {
    const { town } = this;
    if (!town || this.out) return;
    this.home = here();
    this.swap(town);
    this.stand(town.doorstep, SIGHT.town);
  }

  /** 小鎮的地圖；在家就沒有 */
  get chart(): Chart | null {
    return this.out ? (this.town?.chart ?? null) : null;
  }

  /** 路邊的香腸攤；在家就沒有 */
  get stall(): Counter | null {
    return this.out ? (this.town?.stall ?? null) : null;
  }

  /** 直接到鎮上另一個地方；null 是回到家門口 */
  async visit(place: Stand | null): Promise<void> {
    const { town } = this;
    if (!town || !this.out) return;
    const stand = place ?? town.doorstep;
    this.ride(null);
    await town.ready(stand);
    this.stand(stand, SIGHT.town);
    town.update(0, 0);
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

  /** 搶一台正在開的車；車上沒人就回 false */
  hijack(part: string, done: () => void): boolean {
    return this.town?.hijack(part, done) ?? false;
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
    this.adapt();
  }

  /** 下雨的傍晚，照在人身上的天光也暗 */
  private adapt(): void {
    dim(this.gloomy ? 0.22 : 1);
  }

  private stand({ x, z, heading }: Stand, far: number): void {
    this.parts.rig.see(far);
    this.parts.rig.arrive({ x, z }, heading);
  }
}
