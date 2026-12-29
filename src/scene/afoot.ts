import * as THREE from 'three';
import type { Breath } from './breath';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import { isBehind } from './nearby';
import type { Spot } from './terrain';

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
}
