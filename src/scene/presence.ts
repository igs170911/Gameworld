import * as THREE from 'three';
import type { Seat } from '../rules/types';
import type { CameraRig } from './cameraRig';
import type { Actor } from './cast';
import type { Home } from './home';
import { isBehind } from './nearby';
import { Carry } from './player/carry';
import type { Gesture, Posture } from './player/performer';
import { Player } from './player/player';

/** 手伸得到多遠 */
export const REACH = 6.5;
/** 丟東西的動作做到這裡才放手 */
const RELEASE = 700;
/** 一步多長，踩下去多大聲 */
const STEP = {
  walk: { length: 7, loud: 0.35 },
  run: { length: 11, loud: 0.6 },
  sneak: { length: 5, loud: 0.08 },
} as const;
/** 掛在半空中、會擋住鏡頭的東西 */
const HANGING = ['lantern1', 'lantern2', 'lamp'] as const;
const ORANGES = ['orange4', 'orange3', 'orange2', 'orange1'] as const;

/** 畫面上某個位置的東西，和它在房間的哪裡 */
export interface Aim {
  readonly part: string;
  readonly x: number;
  readonly z: number;
}

/** 你在這個場景裡的身體：站、蹲、做動作、拿東西 */
export class Presence {
  /** 丟東西打到人的時候通知 */
  onHit: (seat: Seat) => void = () => undefined;
  /** 每踩一步通知一次，和多大聲 */
  onStep: (loud: number) => void = () => undefined;
  private stride = 0;
  private player: Player | null = null;
  private readonly carry = new Carry();
  private readonly hanging: readonly ReturnType<typeof measure>[];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly rig: CameraRig,
    private readonly home: Home,
  ) {
    this.hanging = HANGING.map((name) => measure(home.thing(name)));
  }

  /** 站起來才需要的角色，開始玩了再下載 */
  async invite(): Promise<void> {
    const { loadPlayer } = await import('./player/model');
    this.player = new Player(await loadPlayer());
    this.scene.add(this.player.group);
  }

  get posture(): Posture {
    return this.player?.performer.posture ?? 'stand';
  }

  get holding(): boolean {
    return this.carry.holding;
  }

  get arrived(): boolean {
    return this.rig.walker.arrived;
  }

  /** 做一個動作；正在做別的就不行 */
  perform(gesture: Gesture): boolean {
    if (!this.player || this.player.performer.busy) return false;
    this.pose('stand');
    this.player.perform(gesture);
    return true;
  }

  pose(posture: Posture): void {
    if (this.player) this.player.performer.posture = posture;
    this.rig.walker.pose(posture);
  }

  rest(): void {
    this.rig.restOnSofa();
    this.pose('rest');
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
    return isBehind(actor, this.rig.walker.at);
  }

  /** 拿一顆橘子在手上 */
  take(): boolean {
    const name = ORANGES.find((orange) => this.home.thing(orange).visible);
    if (!name || !this.perform('reach')) return false;
    this.home.thing('stalk').visible = false;
    return this.carry.take(this.home.thing(name));
  }

  /** 往鏡頭看的方向丟；說了要丟誰就瞄準他 */
  throw(seat?: Seat): boolean {
    if (!this.carry.holding || !this.perform('throw')) return false;
    const { camera, walker } = this.rig;
    const head = this.home.actors.find((actor) => actor.seat === seat)?.neck;
    const toward = camera.getWorldDirection(new THREE.Vector3());
    if (head) toward.set(head.x - walker.at.x, 0, head.z - walker.at.z).normalize();
    walker.turnTo({ x: walker.at.x + toward.x, z: walker.at.z + toward.z });
    window.setTimeout(() => {
      this.carry.throw(toward);
    }, RELEASE);
    return true;
  }

  putBack(): void {
    this.carry.putBack();
  }

  update(dt: number): void {
    const { player, rig, home } = this;
    if (!player) return;
    const { performer } = player;
    rig.frozen = performer.planted;
    if (performer.posture === 'rest' && rig.walker.speed > 0) this.pose('stand');
    rig.walker.crouched = performer.posture === 'crouch';
    this.tread(dt);
    this.clearSight();
    player.update(rig.walker, rig.camera.position, dt);
    const targets = home.actors.map(({ seat, neck }) => ({ name: seat, head: neck }));
    const seat = this.carry.update(player.hand, targets, dt);
    if (seat !== null) this.onHit(seat);
  }

  private tread(dt: number): void {
    const { speed, gait } = this.rig.walker;
    this.stride += speed * dt;
    if (speed === 0) this.stride = 0;
    if (this.stride < STEP[gait].length || this.player?.performer.busy) return;
    this.stride = 0;
    this.onStep(STEP[gait].loud);
  }

  /** 鏡頭跟你中間隔著吊燈或燈籠，就先不畫它 */
  private clearSight(): void {
    const { head, camera } = this.rig;
    const sight = new THREE.Line3(head, camera.position);
    const apart = head.distanceTo(camera.position) > 1;
    for (const { mesh, center, radius } of this.hanging) {
      const near = sight.closestPointToPoint(center, true, new THREE.Vector3());
      mesh.visible = !apart || near.distanceTo(center) > radius;
    }
  }
}

function measure(mesh: THREE.Mesh): { mesh: THREE.Mesh; center: THREE.Vector3; radius: number } {
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  return { mesh, center: box.getCenter(new THREE.Vector3()), radius: Math.max(size.x, size.z) };
}
