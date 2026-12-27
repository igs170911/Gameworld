import * as THREE from 'three';
import type { Figure } from './people/figure';
import type { Spot } from './terrain';
import type { Mount } from './walker';

/** 坐在車上的哪裡，從車子中心的地面量；手握在哪。坐在車裡看不到人的就沒有 */
export interface Seating extends Mount {
  readonly seat: {
    readonly high: number;
    readonly back: number;
    /** 右手握把：往旁邊、往上、往前；左手對稱 */
    readonly grip: readonly [number, number, number];
    /** 腳踩在哪；沒寫就自然放著 */
    readonly pedal?: readonly [number, number, number];
  } | null;
  /** 下車站在哪 */
  readonly door: Spot;
}

const SIDES = ['L', 'R'] as const;

/** 轉一個關節，讓 end 靠近 goal */
function swing(joint: THREE.Object3D, end: THREE.Object3D, goal: THREE.Vector3): void {
  const from = joint.getWorldPosition(new THREE.Vector3());
  const now = end.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(now, goal.clone().sub(from).normalize());
  const parent = joint.parent?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
  const world = joint.getWorldQuaternion(new THREE.Quaternion());
  joint.quaternion.copy(parent.invert().multiply(turn).multiply(world));
  joint.updateWorldMatrix(false, true);
}

/** 從身體到末端的三個關節 */
const ARM = ['arm', 'fore', 'hand'] as const;
const LEG = ['thigh', 'shin', 'foot'] as const;

/** 手伸到握把上、腳踩到踏板上：中間和根部的關節輪流轉，幾次就碰得到 */
function reach(
  body: THREE.Object3D,
  limb: typeof ARM | typeof LEG,
  side: 'L' | 'R',
  goal: THREE.Vector3,
): void {
  const [root, middle, end] = limb.map((name) => body.getObjectByName(`${name}${side}`));
  if (!root || !middle || !end) return;
  for (let i = 0; i < 6; i++) {
    swing(middle, end, goal);
    swing(root, end, goal);
  }
}

/** 坐好、手握好。每一格在身體的動作之後做 */
export function sitOn(figure: Figure, { at, heading, seat }: Seating): void {
  const { group } = figure;
  group.visible = seat !== null;
  if (!seat) return;
  const [ux, uz] = [Math.sin(heading), Math.cos(heading)];
  group.rotation.y = heading;
  group.position.x = at.x - ux * seat.back;
  group.position.z = at.z - uz * seat.back;
  const floor = group.position.y;
  group.position.y += seat.high;
  group.updateWorldMatrix(true, true);
  const spot = ([aside, high, ahead]: readonly [number, number, number], side: 'L' | 'R') => {
    // 面向前方時，左手在 +x 那邊
    const out = side === 'L' ? aside : -aside;
    const [x, z] = [at.x + ux * ahead + uz * out, at.z + uz * ahead - ux * out];
    return new THREE.Vector3(x, floor + high, z);
  };
  for (const side of SIDES) {
    reach(group, ARM, side, spot(seat.grip, side));
    if (seat.pedal) reach(group, LEG, side, spot(seat.pedal, side));
  }
}
