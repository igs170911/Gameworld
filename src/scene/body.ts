import type * as THREE from 'three';
import { Afoot } from './afoot';
import { apartFrom, glide, keepClear, roomToFall } from './collide';
import { knockback } from './knock';
import { wallNear } from './lounge';
import type { Figure } from './people/figure';
import type { Gesture, Posture } from './people/performer';
import { isCarried, keepsSeat } from './people/performer';
import type { Seating } from './rider';
import type { Sidle } from './sidle';
import type { Swim } from './swim';
import type { Spot } from './terrain';

/** 被車撞到飛多遠 */
const THROWN = 17;
/** 躲到牆邊、探頭出去，比倒下去快幾倍 */
const SNAPPY = 2.2;

/** 你的身體能擺出來的樣子：姿勢、動作、坐車、倒地 */
export class Body extends Afoot {
  protected figure: Figure | null = null;
  protected seating: Seating | null = null;
  /** 正往這裡滑：倒下、靠牆、閃開 */
  private fallen: Spot | null = null;

  /** 在水裡的樣子：多深、是不是在游、有沒有潛下去 */
  get swim(): Swim {
    return this.rig.walker.swim;
  }

  /** 腳比地板高多少 */
  get lift(): number {
    return this.rig.walker.lift;
  }

  /** 離開地面幾秒了 */
  get falling(): number {
    return this.rig.walker.fall.airtime;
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
  protected get free(): Figure | null {
    const { figure } = this;
    const { busy = true, down = true, doing = null } = figure?.performer ?? {};
    // 擋下一拳以後可以馬上還手
    const tied = busy && doing !== 'parry';
    return this.seating || tied || down ? null : figure;
  }

  /** 做一個動作；正在做別的、或躺在地上就不行 */
  perform(gesture: Gesture): boolean {
    const figure = this.free;
    if (!figure || (this.swim.on && !isCarried(gesture))) return false;
    if (!keepsSeat(this.posture, gesture)) this.pose('stand');
    figure.perform(gesture);
    if (gesture === 'roll') this.rig.walker.dash(figure.lengthOf('roll') * 0.8);
    return true;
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

  /** 被車撞飛：往那個方向翻出去，躺在地上 */
  fling(heading: number): void {
    const { walker } = this.rig;
    // 臉朝著撞過來的車，往後飛
    walker.heading = heading + Math.PI;
    this.pose('lying');
    this.figure?.perform('flung');
    this.fallen = knockback(walker.at, heading, THROWN).goal;
  }

  /** 橫著走、貼牆走 */
  get sidle(): Sidle {
    return this.rig.walker.sidle;
  }

  /** 正在做別的動作 */
  get busy(): boolean {
    return this.figure?.performer.busy ?? true;
  }

  get down(): boolean {
    return this.figure?.performer.down ?? false;
  }

  /** 身體轉向這個方向 */
  face(heading: number): void {
    this.rig.walker.heading = heading;
  }

  /** 每一格往那裡靠一點 */
  glideTo(spot: Spot, dt: number): void {
    const { walker } = this.rig;
    walker.at = keepClear(glide(walker.at, spot, dt * SNAPPY));
  }

  /** 舉起手擋；正在忙就不行 */
  shield(): boolean {
    if (!this.free || this.lifting || this.swim.on) return false;
    this.pose('block');
    return true;
  }

  /** 擋下一拳，晃一下 */
  parry(): void {
    this.figure?.perform('parry');
  }

  /** 邊做動作邊滑過去：閃開、撲上去 */
  slideTo(spot: Spot): void {
    this.fallen = keepClear(spot);
  }

  /** 不要跟這個人疊在一起 */
  keepOff(spot: Spot): void {
    const { walker } = this.rig;
    if (this.seating || this.figure?.performer.down) return;
    const clear = apartFrom(spot, walker.at);
    if (clear !== walker.at) walker.at = keepClear(clear);
  }

  /** 正往哪裡滑；動作做完就停 */
  protected drift(dt: number): void {
    const { fallen, figure } = this;
    if (!fallen) return;
    const { walker } = this.rig;
    walker.at = glide(walker.at, fallen, dt);
    if (this.posture === 'stand' && !figure?.performer.planted) this.fallen = null;
  }

  /** 從地上爬起來 */
  recover(): void {
    this.pose('stand');
    this.figure?.perform('getUp');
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

  /** 不坐了、不靠了，站起來走 */
  protected rouse(figure: Figure): void {
    const low = figure.performer.posture === 'ground';
    this.pose('stand');
    if (low) figure.perform('rise');
  }
}
