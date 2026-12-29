import * as THREE from 'three';
import { Afoot } from './afoot';
import type { CameraRig } from './cameraRig';
import { blinkAt } from './cast';
import type { Home } from './home';
import type { Look } from './people/clothes';
import type { Outfit } from './people/outfit';
import type { Gesture, Posture } from './people/performer';
import { keepsSeat, LOUNGING } from './people/performer';
import { wallNear } from './lounge';
import { Restless } from './people/restless';
import type { Seating } from './rider';
import { hangOn, sitOn } from './rider';
import type { Spot } from './terrain';
import { glide, roomToFall } from './collide';
import { Figure } from './people/figure';
import { Hanging } from './hanging';
import { Tread } from './tread';
import type { Shot } from './viewfinder';
import { lookThrough } from './viewfinder';

/** 鏡頭貼到頭上時就不畫自己，不然會看到頭的裡面 */
const TOO_CLOSE = 4.5;
/** 動作最後留一點時間接下一個 */
const BLEND = 0.12;
/** 掉多高要彎一下膝蓋、多高要翻滾 */
const DROP = { bend: 5, roll: 17 } as const;
/** 離地幾秒才算在往下掉 */
const FLOATING = 0.08;
/** 跑多快，跳起來才是助跑跳 */
const SPRINGY = 15;

/** 你在這個場景裡的身體：站、蹲、做動作 */
export class Presence extends Afoot {
  /** 每踩一步通知一次，和多大聲 */
  onStep: (loud: number) => void = () => undefined;
  /** 從高處跳下來落地 */
  onLand: () => void = () => undefined;
  /** 正在按快門：這一格從手機看出去 */
  shot: Shot | null = null;
  private readonly tread = new Tread();
  private readonly restless = new Restless(Math.random);
  private fallen: Spot | null = null;
  private seating: Seating | null = null;
  private figure: Figure | null = null;
  private readonly indoorLight: THREE.Texture;
  private readonly hanging: Hanging;

  constructor(
    private readonly scene: THREE.Scene,
    rig: CameraRig,
    home: Home,
  ) {
    super(rig);
    this.indoorLight = home.surroundings;
    this.hanging = new Hanging(home);
    this.rig.walker.fall.onLand = (drop) => {
      this.land(drop);
    };
    this.rig.walker.routine.onLeg = (stunt) => {
      this.figure?.perform(stunt);
      return (this.figure?.lengthOf(stunt) ?? 1) - BLEND;
    };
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

  get hand(): THREE.Object3D | undefined {
    return this.figure?.hand;
  }

  /** 正用兩手把東西舉過頭 */
  get lifting(): boolean {
    return this.figure?.lifting ?? false;
  }

  set lifting(lifting: boolean) {
    if (this.figure) this.figure.lifting = lifting;
  }

  /** 閒著的身體；正在做別的、騎車或躺在地上就沒有 */
  private get free(): Figure | null {
    const { figure } = this;
    const { busy = true, down = true } = figure?.performer ?? {};
    return this.seating || busy || down ? null : figure;
  }

  /** 做一個動作；正在做別的、或躺在地上就不行 */
  perform(gesture: Gesture): boolean {
    const figure = this.free;
    if (!figure) return false;
    if (!keepsSeat(this.posture, gesture)) this.pose('stand');
    figure.perform(gesture);
    if (gesture === 'roll') this.rig.walker.dash(figure.lengthOf('roll') * 0.8);
    return true;
  }

  /** 往前跳：面前有牆就翻過去、爬上去，在跑就助跑跳 */
  leap(): boolean {
    const { free, rig } = this;
    if (!free) return false;
    if (rig.walker.scramble()) return true;
    return this.perform(rig.walker.speed > SPRINGY ? 'leap' : 'jump');
  }

  /** 落地：高的時候彎膝蓋，跑著從更高的地方跳下來就翻滾 */
  private land(drop: number): void {
    if (drop < DROP.bend) return;
    this.onLand();
    if (drop > DROP.roll && this.speed > SPRINGY) this.perform('roll');
    else this.perform('land');
  }

  /** 挨打縮一下；正在做的動作會被打斷 */
  flinch(): void {
    if (this.figure && !this.figure.performer.down) this.figure.perform('flinch');
  }

  pose(posture: Posture): void {
    if (posture === 'stand' || posture === 'crouch') this.fallen = null;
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
    this.pose('stand');
    this.figure?.perform('getUp');
  }

  rest(): void {
    this.rig.restOnSofa();
    this.pose('rest');
  }

  /** 直接坐在地上，或找最近的牆靠著；附近沒有牆就回 false */
  lounge(how: 'ground' | 'lean'): boolean {
    const { walker } = this.rig;
    const wall = how === 'lean' ? wallNear(walker.at) : null;
    const { free } = this;
    if (!free || (how === 'lean' && !wall)) return false;
    this.pose(how);
    if (how === 'ground') free.perform('settle');
    this.fallen = wall;
    if (wall) walker.heading = wall.heading;
    return true;
  }

  update(dt: number): void {
    const { figure, rig } = this;
    if (!figure) return;
    const { performer } = figure;
    const { walker, camera } = rig;
    rig.frozen = performer.planted;
    if (LOUNGING.has(performer.posture) && walker.speed > 0) this.rouse(figure);
    if (this.fallen) walker.at = glide(walker.at, this.fallen, dt);
    walker.crouched = performer.posture === 'crouch';
    performer.airborne = walker.fall.airtime > FLOATING;
    const loud = this.tread.update(walker, dt, performer.busy || performer.airborne);
    if (loud !== null) this.onStep(loud);
    this.idle(dt, figure);
    this.hanging.clear(rig.head, camera.position);
    figure.update(walker, dt);
    if (this.seating) sitOn(figure, this.seating);
    if (walker.routine.hold) hangOn(figure, walker.routine.hold);
    figure.face.show({ blink: blinkAt(performance.now() / 1000, 0), smile: 0.2 });
    this.reveal(figure);
  }

  /** 鏡頭貼太近就不畫自己；按快門的那一格換成手機看到的 */
  private reveal(figure: Figure): void {
    const { walker, camera } = this.rig;
    if (this.seating) return;
    const { x, z } = walker.at;
    figure.group.visible =
      camera.position.distanceTo(new THREE.Vector3(x, walker.head, z)) > TOO_CLOSE;
    if (this.shot) this.snap(this.shot, figure);
  }

  /** 這一格從手機看出去；手機自己不會入鏡 */
  private snap(shot: Shot, figure: Figure): void {
    const { walker, camera } = this.rig;
    figure.stow();
    figure.group.visible = shot === 'selfie';
    const head = new THREE.Vector3(walker.at.x, walker.head, walker.at.z);
    lookThrough(camera, shot, { head, heading: figure.group.rotation.y });
  }

  /** 不坐了、不靠了，站起來走 */
  private rouse(figure: Figure): void {
    const low = figure.performer.posture === 'ground';
    this.pose('stand');
    if (low) figure.perform('rise');
  }

  /** 站著沒事做，自己會動一動 */
  private idle(dt: number, figure: Figure): void {
    const { performer } = figure;
    const resting = this.rig.walker.speed === 0 && performer.posture === 'stand';
    const fidget = this.restless.update(dt, resting && !performer.busy && !this.lifting);
    if (fidget) figure.perform(fidget);
  }
}
