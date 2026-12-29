import * as THREE from 'three';

/** 上半身從這個關節開始轉 */
const JOINT = 'spine1';
const BASE = ['hips', 'spine'] as const;
const EASE = 16;

/** 瞄準時把上半身轉過去：往上看、往下看、腳往旁邊走的時候，手都對著準心 */
export class Brace {
  private readonly joint: THREE.Object3D | undefined;
  /** 站直的時候，腰是什麼角度；走路、蹲著時腰會晃，瞄準要穩住 */
  private readonly upright = new THREE.Quaternion();
  private share = 0;
  private readonly aim = { pitch: 0, twist: 0 };

  constructor(
    private readonly body: THREE.Object3D,
    idle: THREE.AnimationClip | undefined,
  ) {
    this.joint = body.getObjectByName(JOINT);
    for (const name of BASE) {
      const track = idle?.tracks.find((one) => one.name === `${name}.quaternion`);
      if (track) this.upright.multiply(new THREE.Quaternion().fromArray(track.values));
    }
  }

  /** 往上看多少、往旁邊轉多少；null 是放下來 */
  turn(aim: { readonly pitch: number; readonly twist: number } | null, dt: number): void {
    this.share += ((aim ? 1 : 0) - this.share) * (1 - Math.exp(-dt * EASE));
    if (aim) Object.assign(this.aim, aim);
    const { joint } = this;
    if (!joint?.parent || this.share < 0.01) return;
    this.body.updateWorldMatrix(true, true);
    const body = this.body.getWorldQuaternion(new THREE.Quaternion()).invert();
    const base = body.multiply(joint.parent.getWorldQuaternion(new THREE.Quaternion()));
    const lean = new THREE.Euler(-this.aim.pitch, this.aim.twist, 0, 'YXZ');
    const goal = new THREE.Quaternion().setFromEuler(lean).multiply(this.upright);
    const local = base.invert().multiply(goal).multiply(joint.quaternion);
    joint.quaternion.slerp(local, this.share);
    joint.updateWorldMatrix(false, true);
  }
}
