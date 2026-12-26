import * as THREE from 'three';
import type { Spot3 } from '../cast';

const GRAVITY = 70;
const THROW = { ahead: 42, up: 12 } as const;
const TABLE = { top: 0.6, radius: 5.4 } as const;
const FLOOR = -6.6;
const WALL = { x: 16.8, back: -16.8, front: 21.3 } as const;
const HIT = 2.2;
const BOUNCE = 0.42;
/** 丟出去多久以後，東西會自己回到原位（阿嬤撿回去） */
const TIDY = 6;
const GRIP = new THREE.Vector3(-0.35, -0.75, 0.25);

export interface Target<Name> {
  readonly name: Name;
  readonly head: Spot3;
}

interface Flight {
  readonly speed: THREE.Vector3;
  time: number;
  hit: boolean;
}

/** 手上的東西：拿著、丟出去、彈幾下，最後回到原位 */
export class Carry {
  private thing: THREE.Mesh | null = null;
  private flight: Flight | null = null;
  private readonly home = new THREE.Matrix4();

  get holding(): boolean {
    return this.thing !== null && this.flight === null;
  }

  /** 拿起一樣東西；手上或空中還有別的就不行 */
  take(thing: THREE.Mesh): boolean {
    if (this.thing) return false;
    thing.updateMatrix();
    this.home.copy(thing.matrix);
    this.thing = thing;
    return true;
  }

  throw(toward: THREE.Vector3): void {
    if (!this.holding) return;
    const speed = toward.clone().setY(0).normalize().multiplyScalar(THROW.ahead);
    speed.y = THROW.up + toward.y * THROW.ahead;
    this.flight = { speed, time: 0, hit: false };
  }

  /** 放回原位 */
  putBack(): void {
    const { thing } = this;
    if (!thing) return;
    this.home.decompose(thing.position, thing.quaternion, thing.scale);
    this.thing = null;
    this.flight = null;
  }

  /** 回傳剛剛打到誰 */
  update<Name>(
    hand: THREE.Object3D | undefined,
    targets: readonly Target<Name>[],
    dt: number,
  ): Name | null {
    const { thing, flight } = this;
    if (!thing) return null;
    if (!flight) {
      if (hand) thing.position.copy(hand.localToWorld(GRIP.clone()));
      return null;
    }
    flight.time += dt;
    if (flight.time > TIDY) {
      this.putBack();
      return null;
    }
    fly(thing, flight, dt);
    const struck = flight.hit
      ? undefined
      : targets.find(({ head }) => thing.position.distanceTo(head) < HIT);
    if (!struck) return null;
    flight.hit = true;
    flight.speed.multiplyScalar(-BOUNCE);
    return struck.name;
  }
}

/** 往前飛、往下掉，碰到牆、桌子、地板就彈回來 */
function fly({ position, rotation }: THREE.Mesh, { speed }: Flight, dt: number): void {
  speed.y -= GRAVITY * dt;
  position.addScaledVector(speed, dt);
  rotation.x += speed.z * dt * 0.4;
  rotation.z -= speed.x * dt * 0.4;
  const onTable = Math.hypot(position.x, position.z) < TABLE.radius && position.y > -1.5;
  const ground = onTable ? TABLE.top : FLOOR;
  if (position.y < ground) {
    position.y = ground;
    speed.y = Math.abs(speed.y) * BOUNCE;
    speed.x *= 0.7;
    speed.z *= 0.7;
  }
  if (Math.abs(position.x) > WALL.x) {
    position.x = Math.sign(position.x) * WALL.x;
    speed.x *= -BOUNCE;
  }
  if (position.z < WALL.back || position.z > WALL.front) {
    position.z = Math.min(WALL.front, Math.max(WALL.back, position.z));
    speed.z *= -BOUNCE;
  }
}
