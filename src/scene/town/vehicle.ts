import * as THREE from 'three';
import { bedAt } from '../pond';
import { keepClear } from '../collide';
import type { Seating } from '../rider';
import type { Block, Spot } from '../terrain';
import { FLOOR } from './ground';
import type { RideKind, RideSpec } from './rides';
import { RIDES } from './rides';

/** 正在開的那台不能擋住自己，先把它的方塊放到很遠的地方 */
const NOWHERE = 1e6;
/** 撞上去剩多少速度 */
const DENT = 0.2;
/** 多快撞到才會有聲音、才會撞倒人 */
export const HARD = 28;
/** 煞車和放開油門時減速多快，跟加速比 */
const BRAKE = 2.6;
const COAST = 0.45;
/** 龍頭跟手跟得多快 */
const STEER = 7;
/** 被踢了晃多久 */
const SHAKE = 0.7;
/** 防盜器叫多久 */
const ALARM = 5;

type Placing = Spot & { readonly heading: number };

/** 一台車：停在路邊、自己在開，或是你在騎 */
export class Vehicle implements Seating {
  readonly spec: RideSpec;
  /** 擋住人和鏡頭的方塊，跟著車子走 */
  readonly block: { -readonly [key in keyof Block]: Block[key] } & { top: number };
  /** 看不見的方塊，用來點這台車 */
  readonly target: THREE.Mesh;
  at: Spot = { x: 0, z: 0 };
  heading = 0;
  speed = 0;
  /** 撞到東西時通知，多大力 */
  onCrash: (speed: number) => void = () => undefined;
  private lean = 0;
  /** 龍頭現在轉多少；跟著手慢慢轉過去，不會一下打到底 */
  private wheel = 0;
  private shaking = 0;
  private wailing = 0;
  /** 你正在開 */
  ridden = false;

  constructor(
    readonly name: string,
    readonly kind: RideKind,
    readonly body: THREE.Object3D,
  ) {
    this.spec = RIDES[kind];
    const [halfX, halfZ] = this.spec.half;
    const top = FLOOR + this.spec.high;
    const flimsy = !this.spec.alarm;
    this.block = { x: NOWHERE, z: NOWHERE, halfX, halfZ, turn: 0, top, flimsy };
    const shape = new THREE.BoxGeometry(halfZ * 2, this.spec.high, halfX * 2);
    this.target = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ visible: false }));
    this.target.name = name;
  }

  get head(): number {
    return this.spec.head;
  }

  get distance(): number {
    return this.spec.distance;
  }

  get effort(): number {
    return Math.min(1, Math.abs(this.speed) / this.spec.top);
  }

  get seat(): Seating['seat'] {
    return this.spec.seat;
  }

  /** 從左邊下車 */
  get door(): Spot {
    const [ux, uz] = this.forward;
    const off = this.spec.half[1] + 3;
    return { x: this.at.x + uz * off, z: this.at.z - ux * off };
  }

  /** 離這個位置比較近的那一邊車門 */
  doorBeside(spot: Spot): Spot {
    const { door, at } = this;
    const across = { x: 2 * at.x - door.x, z: 2 * at.z - door.z };
    const far = (goal: Spot): number => Math.hypot(goal.x - spot.x, goal.z - spot.z);
    return far(door) <= far(across) ? door : across;
  }

  /** 有人在開 */
  get running(): boolean {
    return this.ridden || this.speed !== 0;
  }

  /** 車頭（1）或車尾（-1）的燈在哪；兩個輪子的只有一顆 */
  lamps(end: 1 | -1): THREE.Vector3[] {
    const [halfX, halfZ] = this.spec.half;
    const sides = this.spec.alarm ? [-0.72, 0.72] : [0];
    const [ux, uz] = this.forward;
    return sides.map((side) => {
      const [on, off] = [halfX * end * 0.98, halfZ * side];
      const high = FLOOR + this.spec.high * (this.spec.alarm ? 0.42 : 0.6);
      return new THREE.Vector3(
        this.at.x + ux * on + uz * off,
        high,
        this.at.z + uz * on - ux * off,
      );
    });
  }

  /** 防盜器正在叫 */
  get alarmed(): boolean {
    return this.wailing > 0;
  }

  park({ x, z, heading }: Placing): void {
    this.at = { x, z };
    this.heading = heading;
    this.show();
  }

  /** 騎上去、下來 */
  occupy(ridden: boolean): void {
    this.ridden = ridden;
    this.speed = this.wheel = 0;
    this.show();
  }

  /** ahead 是油門（往回是倒車），aside 是龍頭 */
  drive(ahead: number, aside: number, dt: number): void {
    const { top, pull, turn } = this.spec;
    const goal = ahead > 0 ? top * ahead : top * 0.25 * ahead;
    const braking = goal * this.speed < 0;
    const change = pull * (braking ? BRAKE : ahead === 0 ? COAST : 1) * dt;
    this.speed += THREE.MathUtils.clamp(goal - this.speed, -change, change);
    const grip = THREE.MathUtils.clamp(this.speed / 22, -1, 1);
    this.wheel += (aside - this.wheel) * (1 - Math.exp(-dt * STEER));
    this.heading -= this.wheel * turn * grip * dt;
    this.lean += (this.wheel * grip * this.spec.lean - this.lean) * (1 - Math.exp(-dt * 6));
    this.roll(dt);
  }

  /** 往前開一格；前面有東西就停下來 */
  private roll(dt: number): void {
    const [ux, uz] = this.forward;
    const step = this.speed * dt;
    const goal = { x: this.at.x + ux * step, z: this.at.z + uz * step };
    // 開不進水裡：車頭到岸邊就停
    const nose = this.spec.half[0] * Math.sign(step);
    const wet = bedAt({ x: goal.x + ux * nose, z: goal.z + uz * nose }) < 0;
    const clear = wet ? this.at : this.squeeze(goal);
    const blocked = Math.hypot(clear.x - goal.x, clear.z - goal.z);
    this.at = clear;
    if (blocked > Math.abs(step) * 0.5 && step !== 0) {
      if (Math.abs(this.speed) > HARD) this.onCrash(Math.abs(this.speed));
      this.speed *= DENT;
    }
  }

  /** 車頭、車尾、車身都不能卡進牆裡 */
  private squeeze(spot: Spot): Spot {
    const [ux, uz] = this.forward;
    const [half, wide] = this.spec.half;
    return [half - wide, wide - half, 0].reduce((at, off) => {
      const part = { x: at.x + ux * off, z: at.z + uz * off };
      const clear = keepClear(part, { body: wide });
      return { x: at.x + clear.x - part.x, z: at.z + clear.z - part.z };
    }, spot);
  }

  private get forward(): readonly [number, number] {
    return [Math.sin(this.heading), Math.cos(this.heading)];
  }

  /** 有沒有壓到這個位置；extra 是多留的距離 */
  covers({ x, z }: Spot, extra = 0): boolean {
    const [ux, uz] = this.forward;
    const [dx, dz] = [x - this.at.x, z - this.at.z];
    const [half, wide] = this.spec.half;
    return Math.abs(dx * ux + dz * uz) < half + extra && Math.abs(dx * uz - dz * ux) < wide + extra;
  }

  /** 被踢一腳 */
  knock(): void {
    this.shaking = SHAKE;
    if (this.spec.alarm) this.wailing = ALARM;
  }

  update(dt: number): void {
    this.shaking = Math.max(0, this.shaking - dt);
    this.wailing = Math.max(0, this.wailing - dt);
    this.show();
  }

  private show(): void {
    const { body, block, target, at, heading } = this;
    const shiver = Math.sin(this.shaking * 48) * 0.022 * (this.shaking / SHAKE);
    body.position.set(at.x, FLOOR, at.z);
    body.rotation.set(0, heading, this.lean + shiver, 'YXZ');
    target.position.set(at.x, FLOOR + this.spec.high / 2, at.z);
    target.rotation.y = heading;
    target.updateMatrixWorld();
    const parked = this.ridden ? { x: NOWHERE, z: NOWHERE } : at;
    Object.assign(block, parked, { turn: Math.PI / 2 - heading });
  }
}
