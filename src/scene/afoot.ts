import * as THREE from 'three';
import type { Breath } from './breath';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import { isBehind } from './nearby';
import type { Spot } from './terrain';

/** 手伸得到多遠 */
export const REACH = 6.5;
/** 畫面上某個位置的東西，和它在房間的哪裡 */
export interface Aim {
  readonly part: string;
  readonly x: number;
  readonly z: number;
}

/** 你的腳：在哪裡、往哪走、還有多少力氣 */
export class Afoot {
  constructor(protected readonly rig: CameraRig) {}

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

  turnTo(spot: Spot): void {
    this.rig.walker.turnTo(spot);
  }

  walkTo(spot: Spot): void {
    this.rig.walker.walkTo(spot);
  }

  /** 直接站到旁邊，面對著它 */
  standAt(spot: Spot, toward: Spot): void {
    const { walker } = this.rig;
    walker.place(spot, walker.heading);
    walker.turnTo(toward);
  }

  /** 按住就全力衝刺，跑累了會自己慢下來 */
  get breath(): Breath {
    return this.rig.walker.breath;
  }

  /** 面前的東西可以翻過去還是爬上去 */
  get obstacle(): 'vault' | 'climb' | null {
    return this.rig.walker.obstacle;
  }

  /** 站在這個人背後 */
  behind(actor: Actor): boolean {
    return isBehind(actor, this.at);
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

  /** 轉過來面對鏡頭，換衣服才看得到正面 */
  showFront(): void {
    const { x, z } = this.rig.camera.position;
    this.rig.walker.turnTo({ x, z });
  }

  /** 鏡頭看的方向 */
  get gaze(): THREE.Vector3 {
    return this.rig.camera.getWorldDirection(new THREE.Vector3());
  }
}
