import * as THREE from 'three';

/** 從身體到末端的三個關節 */
export const ARM = ['arm', 'fore', 'hand'] as const;
export const LEG = ['thigh', 'shin', 'foot'] as const;
type Limb = typeof ARM | typeof LEG;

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

/** 手或腳要碰到哪裡；firm 是多聽話，0 就完全照動作擺 */
export interface Touchdown {
  readonly limb: Limb;
  readonly side: 'L' | 'R';
  readonly goal: THREE.Vector3;
  readonly firm?: number;
}

/** 手伸到那裡、腳踩到那裡：中間和根部的關節輪流轉，幾次就碰得到 */
export function reach(body: THREE.Object3D, { limb, side, goal, firm = 1 }: Touchdown): void {
  const [root, middle, end] = limb.map((name) => body.getObjectByName(`${name}${side}`));
  if (!root || !middle || !end) return;
  const before = [root, middle].map((joint) => joint.quaternion.clone());
  for (let i = 0; i < 6; i++) {
    swing(middle, end, goal);
    swing(root, end, goal);
  }
  if (firm >= 1) return;
  for (const [i, joint] of [root, middle].entries()) {
    const free = before[i];
    if (free) joint.quaternion.copy(free.slerp(joint.quaternion, firm));
  }
  root.updateWorldMatrix(false, true);
}
