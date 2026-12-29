import * as THREE from 'three';
import type { Spot3 } from '../cast';
import type { PropSpec, Stuff } from './catalog';
import { specFor } from './catalog';
import { Shards } from './shards';
import type { Tumbler } from './tumble';
import { sizeOf, submerged, tumble } from './tumble';

/** 打破的門檻、會發出聲音的門檻 */
const BREAKS = 17;
const LOUD = 7;
/** 掉多快進水才會濺起來 */
const SPLASHY = 15;
/** 打得到人的速度和距離 */
const HARMFUL = 13;
const NEAR = 2;
/** 沒人碰以後多久，阿嬤會收回原位 */
const TIDY = 40;
const LOOSE: PropSpec = { stuff: 'soft', mass: 0.6 };

export type Mishap =
  | { readonly kind: 'broke'; readonly name: string }
  | { readonly kind: 'landed'; readonly stuff: Stuff; readonly loud: number }
  | { readonly kind: 'sank'; readonly at: Spot3; readonly size: number }
  | {
      readonly kind: 'hit';
      readonly target: string;
      readonly mass: number;
      readonly thrower: string;
    };
export interface Target {
  readonly name: string;
  readonly at: Spot3;
}

interface Body extends Tumbler {
  readonly spec: PropSpec;
  readonly home: THREE.Matrix4;
  /** 誰丟的；丟的人不會打到自己 */
  thrower: string;
  /** 這一趟還能打到人 */
  live: boolean;
  idle: number;
}

/** 屋裡所有能搬動的東西：被打翻、被丟出去、摔破，最後收回原位 */
export class Props {
  readonly shards = new Shards();
  private readonly meshes = new Map<string, THREE.Mesh>();
  private readonly bodies = new Map<string, Body>();

  /** 動過、還沒收好的東西 */
  get messy(): number {
    return this.bodies.size;
  }

  add(mesh: THREE.Mesh, name = mesh.name): void {
    this.meshes.set(name, mesh);
  }

  mesh(name: string): THREE.Mesh | undefined {
    return this.meshes.get(name);
  }

  specOf(name: string): PropSpec {
    return specFor(name) ?? LOOSE;
  }

  /** 還在、還沒破的東西 */
  whole(): readonly THREE.Mesh[] {
    return [...this.meshes.values()].filter((mesh) => mesh.visible);
  }

  /** 推一把；越重動得越少 */
  push(name: string, force: THREE.Vector3, thrower = ''): void {
    const body = this.wake(name);
    if (!body) return;
    const { mass } = body.spec;
    body.speed.addScaledVector(force, 1 / mass);
    const roll = new THREE.Vector3(force.z, 0, -force.x).multiplyScalar(0.35 / mass);
    body.spin.add(roll);
    body.thrower = thrower;
    body.live = true;
  }

  /** 拿在手上：不受重力，位置由手決定 */
  lift(name: string): THREE.Mesh | null {
    const body = this.wake(name);
    if (!body) return null;
    body.asleep = true;
    body.idle = -Infinity;
    return body.mesh;
  }

  /** 從手上丟出去，或輕輕放下（speed 是 0） */
  release(name: string, speed: THREE.Vector3, thrower: string): void {
    const body = this.wake(name);
    if (!body) return;
    body.speed.copy(speed);
    body.spin.set(speed.z, 0, -speed.x).multiplyScalar(0.3);
    body.thrower = thrower;
    body.live = true;
  }

  /** 全部收回原位 */
  tidy(): void {
    for (const name of [...this.bodies.keys()]) this.putBack(name);
    this.shards.clear();
  }

  putBack(name: string): void {
    const body = this.bodies.get(name);
    if (!body) return;
    const { mesh, home } = body;
    home.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.visible = mesh.userData['spare'] !== true;
    this.bodies.delete(name);
  }

  smash(name: string): Mishap | null {
    const body = this.wake(name);
    const color = body?.spec.shards;
    if (!body || color === undefined) return null;
    const { mesh, half } = body;
    this.shards.burst(mesh.position, {
      color,
      count: 12 + Math.round(half.length() * 6),
      force: 14,
    });
    mesh.visible = false;
    body.asleep = true;
    return { kind: 'broke', name };
  }

  update(dt: number, targets: readonly Target[]): Mishap[] {
    this.shards.update(dt);
    const mishaps: Mishap[] = [];
    for (const [name, body] of this.bodies) {
      if (body.asleep) {
        body.idle += dt;
        if (body.idle > TIDY) this.putBack(name);
        continue;
      }
      const hit = strikes(body, targets);
      if (hit) mishaps.push(hit);
      const above = !submerged(body.mesh.position) && body.speed.y < -SPLASHY;
      const impact = tumble(body, dt);
      if (above && submerged(body.mesh.position)) mishaps.push(sink(body));
      const mishap = this.landing(name, body, impact);
      if (mishap) mishaps.push(mishap);
    }
    return mishaps;
  }

  private landing(name: string, { spec }: Body, impact: number): Mishap | null {
    if (impact > BREAKS && spec.shards !== undefined) return this.smash(name);
    if (impact < LOUD || spec.stuff === 'paper') return null;
    return { kind: 'landed', stuff: spec.stuff, loud: Math.min(1, impact / 30) };
  }

  /** 開始受物理影響；第一次動的時候記住原位 */
  private wake(name: string): Body | null {
    const mesh = this.meshes.get(name);
    if (!mesh) return null;
    const known = this.bodies.get(name);
    if (known) {
      known.asleep = false;
      known.idle = 0;
      return known;
    }
    mesh.updateMatrix();
    const spec = this.specOf(name);
    const body: Body = {
      mesh,
      spec,
      ...sizeOf(mesh),
      speed: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      floats: spec.stuff === 'paper',
      buoyant: spec.stuff !== 'china' && spec.stuff !== 'metal',
      home: mesh.matrix.clone(),
      asleep: false,
      thrower: '',
      live: false,
      idle: 0,
    };
    this.bodies.set(name, body);
    return body;
  }
}

/** 撲通一聲掉進水裡 */
function sink({ mesh, half }: Body): Mishap {
  const { x, y, z } = mesh.position;
  return { kind: 'sank', at: { x, y, z }, size: Math.min(1, half.length() / 3) };
}

function strikes(body: Body, targets: readonly Target[]): Mishap | null {
  const { mesh, half, speed, thrower, spec } = body;
  if (!body.live || speed.length() < HARMFUL) return null;
  const reach = NEAR + half.length() * 0.6;
  const target = targets.find(({ name, at }) => {
    return name !== thrower && mesh.position.distanceTo(at) < reach;
  });
  if (!target) return null;
  body.live = false;
  speed.multiplyScalar(-0.25);
  return { kind: 'hit', target: target.name, mass: spec.mass, thrower };
}
