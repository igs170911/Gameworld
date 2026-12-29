import * as THREE from 'three';
import { depthAt } from '../pond';
import { here } from '../terrain';
import { bounceOff, groundAt } from './ground';

export const GRAVITY = 70;
const BOUNCE = 0.32;
const PAPER_FALL = 6;
/** 慢到這樣就當作停了 */
const STILL = 0.8;
const SETTLE = 9;
const UP = new THREE.Vector3(0, 1, 0);
const THIN = 0.04;
/** 水的阻力、浮力 */
const WATER = { drag: 7, lift: 30 } as const;

/** 一樣正在飛、正在滾的東西 */
export interface Tumbler {
  readonly mesh: THREE.Mesh;
  /** 長寬高的一半 */
  readonly half: THREE.Vector3;
  /** 模型本身斜著放（籐椅），長寬要順著這個方向量 */
  readonly grain: THREE.Quaternion;
  readonly speed: THREE.Vector3;
  readonly spin: THREE.Vector3;
  readonly floats: boolean;
  /** 掉到水裡會浮起來 */
  readonly buoyant?: boolean;
  asleep: boolean;
}

const STEPS = 18;

/** 轉到哪個方向量，長寬最剛好 */
export function sizeOf({ geometry }: THREE.Mesh): Pick<Tumbler, 'half' | 'grain'> {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const fits = Array.from({ length: STEPS }, (_, i) => {
    const grain = new THREE.Quaternion().setFromAxisAngle(UP, (i / STEPS) * (Math.PI / 2));
    const back = new THREE.Matrix4().makeRotationFromQuaternion(grain.clone().invert());
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    for (let k = 0; k < position.count; k += Math.ceil(position.count / 400))
      box.expandByPoint(point.fromBufferAttribute(position, k).applyMatrix4(back));
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    return { grain, half: half.max(new THREE.Vector3(THIN, THIN, THIN)) };
  });
  const area = ({ x, z }: THREE.Vector3): number => x * z;
  return fits.reduce((a, b) => (area(b.half) < area(a.half) * 0.97 ? b : a));
}

/** 現在這個角度，中心離最低點多高 */
function reachDown({ mesh, half, grain }: Tumbler): number {
  // 世界的上方，在它自己的座標裡是哪個方向
  const { x, y, z } = UP.clone().applyQuaternion(mesh.quaternion.clone().multiply(grain).invert());
  return Math.abs(x) * half.x + Math.abs(y) * half.y + Math.abs(z) * half.z;
}

/** 往最接近的那一面躺平 */
function settle(body: Tumbler, dt: number): void {
  const { quaternion } = body.mesh;
  const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  const facing = axes.map((axis) => axis.applyQuaternion(body.grain).applyQuaternion(quaternion));
  const [flat] = facing.sort((a, b) => Math.abs(b.y) - Math.abs(a.y));
  if (!flat) return;
  if (flat.y < 0) flat.negate();
  const goal = new THREE.Quaternion().setFromUnitVectors(flat, UP).multiply(quaternion);
  quaternion.slerp(goal, 1 - Math.exp(-SETTLE * dt));
}

function turn({ mesh, spin }: Tumbler, dt: number): void {
  const angle = spin.length() * dt;
  if (angle === 0) return;
  const step = new THREE.Quaternion().setFromAxisAngle(spin.clone().normalize(), angle);
  mesh.quaternion.premultiply(step).normalize();
}

/** 在埤塘的水面下 */
export function submerged(at: THREE.Vector3): boolean {
  const { pond, room } = here();
  return pond !== undefined && depthAt(at) > 0 && at.y < room.floor + pond.water;
}

/** 在水裡：很快慢下來；浮得起來的就停在水面 */
function wade({ mesh, speed, spin, buoyant }: Tumbler, dt: number): void {
  const drag = Math.exp(-WATER.drag * dt);
  speed.multiplyScalar(drag);
  spin.multiplyScalar(drag);
  if (!buoyant) return;
  const { pond, room } = here();
  const deep = room.floor + (pond?.water ?? 0) - mesh.position.y;
  speed.y += (GRAVITY + Math.min(3, deep) * WATER.lift) * dt;
}

/** 往前算一小步；回傳這一步撞得多大力，沒撞到是 0 */
export function tumble(body: Tumbler, dt: number): number {
  const { mesh, speed, spin } = body;
  const { position } = mesh;
  speed.y -= GRAVITY * dt;
  if (submerged(position)) wade(body, dt);
  if (body.floats) {
    speed.y = Math.max(speed.y, -PAPER_FALL);
    speed.x *= Math.exp(-1.5 * dt);
    speed.z *= Math.exp(-1.5 * dt);
  }
  const before = speed.length();
  position.addScaledVector(speed, dt);
  turn(body, dt);
  const low = position.y - reachDown(body);
  const wall = bounceOff(position, speed, low, BOUNCE);
  const ground = groundAt(position, low + Math.max(0, -speed.y * dt) + 0.3);
  if (low > ground + 0.01) return wall ? before : 0;
  position.y += ground - low;
  const impact = Math.max(0, -speed.y);
  speed.y = impact > 5 ? impact * BOUNCE : 0;
  const drag = Math.exp(-5 * dt);
  speed.x *= drag;
  speed.z *= drag;
  spin.multiplyScalar(drag);
  settle(body, dt);
  if (speed.length() < STILL && spin.length() < STILL) rest(body, ground);
  return wall ? Math.max(before, impact) : impact;
}

function rest(body: Tumbler, ground: number): void {
  // 一次躺平，不要永遠差一點點
  settle(body, 1);
  body.mesh.position.y = ground + reachDown(body);
  body.speed.setScalar(0);
  body.spin.setScalar(0);
  body.asleep = true;
}
