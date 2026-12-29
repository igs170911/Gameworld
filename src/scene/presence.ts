import * as THREE from 'three';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import { blinkAt } from './cast';
import type { Home } from './home';
import { isBehind } from './nearby';
import type { Look } from './people/clothes';
import type { Outfit } from './people/outfit';
import type { Gesture, Posture } from './people/performer';
import { Restless } from './people/restless';
import type { Seating } from './rider';
import { sitOn } from './rider';
import type { Spot } from './terrain';
import { glide, roomToFall } from './collide';
import { Figure } from './people/figure';

/** 手伸得到多遠 */
export const REACH = 6.5;
/** 鏡頭貼到頭上時就不畫自己，不然會看到頭的裡面 */
const TOO_CLOSE = 4.5;
/** 一步多長，踩下去多大聲 */
const STEP = {
  walk: { length: 7.5, loud: 0.35 },
  run: { length: 10.8, loud: 0.6 },
  sneak: { length: 5, loud: 0.08 },
} as const;
/** 掛在半空中、會擋住鏡頭的東西 */
const HANGING = ['lantern1', 'lantern2', 'lamp'] as const;

/** 畫面上某個位置的東西，和它在房間的哪裡 */
export interface Aim {
  readonly part: string;
  readonly x: number;
  readonly z: number;
}

/** 你在這個場景裡的身體：站、蹲、做動作 */
export class Presence {
  /** 每踩一步通知一次，和多大聲 */
  onStep: (loud: number) => void = () => undefined;
  private stride = 0;
  private readonly restless = new Restless(Math.random);
  private fallen: Spot | null = null;
  private seating: Seating | null = null;
  private figure: Figure | null = null;
  private readonly indoorLight: THREE.Texture;
  private readonly hanging: readonly THREE.Mesh[];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly rig: CameraRig,
    home: Home,
  ) {
    this.indoorLight = home.surroundings;
    this.hanging = HANGING.map((name) => home.thing(name));
  }

  /** 站起來才看得到自己，開始玩了再下載 */
  async invite(look: Look): Promise<void> {
    const [{ loadFigure }, { selfIn }] = await Promise.all([
      import('./people/model'),
      import('./people/self'),
    ]);
    this.figure = new Figure(await loadFigure(selfIn(look), this.indoorLight));
    this.scene.add(this.figure.group);
  }

  /** 身上照到哪裡的光；null 是家裡的 */
  light(surroundings: THREE.Texture | null): void {
    this.figure?.lightBy(surroundings ?? this.indoorLight);
  }

  /** 身上的衣服；還沒下載好就沒有 */
  get outfit(): Outfit | null {
    return this.figure?.outfit ?? null;
  }

  /** 轉過來面對鏡頭，換衣服才看得到正面 */
  showFront(): void {
    const { x, z } = this.rig.camera.position;
    this.rig.walker.turnTo({ x, z });
  }

  /** 正騎著車 */
  get riding(): boolean {
    return this.seating !== null;
  }

  /** 車子現在多快，0 到 1 */
  get effort(): number {
    return this.seating?.effort ?? 0;
  }

  /** 騎上去；null 是下車，站到車子旁邊 */
  ride(seating: Seating | null): void {
    const { walker } = this.rig;
    if (this.seating) walker.place(this.seating.door, this.seating.heading);
    this.seating = walker.mount = seating;
    this.pose(seating ? 'rest' : 'stand');
  }

  get posture(): Posture {
    return this.figure?.performer.posture ?? 'stand';
  }

  /** 正在做哪個動作 */
  get doing(): Gesture | null {
    return this.figure?.performer.doing ?? null;
  }

  get arrived(): boolean {
    return this.rig.walker.arrived;
  }

  get at(): Spot {
    return this.rig.walker.at;
  }

  /** 現在每秒走多快 */
  get speed(): number {
    return this.rig.walker.speed;
  }

  get heading(): number {
    return this.rig.walker.heading;
  }

  /** 頭的位置，東西會不會打到用這個算 */
  get head(): THREE.Vector3 {
    const { at, head } = this.rig.walker;
    return new THREE.Vector3(at.x, head - 1.5, at.z);
  }

  get hand(): THREE.Object3D | undefined {
    return this.figure?.hand;
  }

  /** 鏡頭看的方向 */
  get gaze(): THREE.Vector3 {
    return this.rig.camera.getWorldDirection(new THREE.Vector3());
  }

  /** 正用兩手把東西舉過頭 */
  get lifting(): boolean {
    return this.figure?.lifting ?? false;
  }

  set lifting(lifting: boolean) {
    if (this.figure) this.figure.lifting = lifting;
  }

  /** 做一個動作；正在做別的、或躺在地上就不行 */
  perform(gesture: Gesture): boolean {
    const { figure } = this;
    if (!figure || this.seating || figure.performer.busy || figure.performer.down) return false;
    this.pose('stand');
    figure.perform(gesture);
    if (gesture === 'roll') this.rig.walker.dash(figure.lengthOf('roll') * 0.8);
    return true;
  }

  /** 挨打縮一下；正在做的動作會被打斷 */
  flinch(): void {
    if (this.figure && !this.figure.performer.down) this.figure.perform('flinch');
  }

  pose(posture: Posture): void {
    if (this.figure) this.figure.performer.posture = posture;
    this.rig.walker.pose(posture);
  }

  /** 被打倒，躺在地上 */
  collapse(): void {
    const { walker } = this.rig;
    this.fallen = roomToFall(walker.at, walker.heading);
    this.pose('down');
  }

  /** 從地上爬起來 */
  recover(): void {
    this.fallen = null;
    this.pose('stand');
    this.figure?.perform('getUp');
  }

  rest(): void {
    this.rig.restOnSofa();
    this.pose('rest');
  }

  turnTo(spot: Spot): void {
    this.rig.walker.turnTo(spot);
  }

  /** 走去摸得到的地方。已經在旁邊就回傳 false */
  approach({ part, x, z }: Aim): boolean {
    const { walker } = this.rig;
    if (part !== 'floor') {
      walker.turnTo({ x, z });
      if (Math.hypot(x - walker.at.x, z - walker.at.z) < REACH) return false;
    }
    walker.walkTo({ x, z });
    return true;
  }

  /** 站在這個人背後 */
  behind(actor: Actor): boolean {
    return isBehind(actor, this.at);
  }

  update(dt: number): void {
    const { figure, rig } = this;
    if (!figure) return;
    const { performer } = figure;
    const { walker, camera } = rig;
    rig.frozen = performer.planted;
    if (performer.posture === 'rest' && walker.speed > 0) this.pose('stand');
    if (this.fallen) walker.at = glide(walker.at, this.fallen, dt);
    walker.crouched = performer.posture === 'crouch';
    this.tread(dt);
    this.idle(dt, figure);
    this.clearSight();
    figure.update(walker, dt);
    if (this.seating) sitOn(figure, this.seating);
    figure.face.show({ blink: blinkAt(performance.now() / 1000, 0), smile: 0.2 });
    if (this.seating) return;
    const { x, z } = walker.at;
    figure.group.visible =
      camera.position.distanceTo(new THREE.Vector3(x, walker.head, z)) > TOO_CLOSE;
  }

  /** 站著沒事做，自己會動一動 */
  private idle(dt: number, figure: Figure): void {
    const { performer } = figure;
    const resting = this.rig.walker.speed === 0 && performer.posture === 'stand';
    const fidget = this.restless.update(dt, resting && !performer.busy && !this.lifting);
    if (fidget) figure.perform(fidget);
  }

  private tread(dt: number): void {
    const { speed, gait } = this.rig.walker;
    this.stride += speed * dt;
    if (speed === 0) this.stride = 0;
    if (this.stride < STEP[gait].length || this.figure?.performer.busy) return;
    this.stride = 0;
    this.onStep(STEP[gait].loud);
  }

  /** 鏡頭跟你中間隔著吊燈或燈籠，就先不畫它 */
  private clearSight(): void {
    const { head, camera } = this.rig;
    const sight = new THREE.Line3(head, camera.position);
    const apart = head.distanceTo(camera.position) > 1;
    for (const mesh of this.hanging) {
      const { geometry, position, material } = mesh;
      const near = sight.closestPointToPoint(position, true, new THREE.Vector3());
      const size = geometry.boundingSphere?.radius ?? 0;
      // 只是不畫，東西還在，照樣可以打到
      (material as THREE.Material).visible = !apart || near.distanceTo(position) > size * 0.7;
    }
  }
}
