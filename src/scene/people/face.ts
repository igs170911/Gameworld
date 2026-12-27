import * as THREE from 'three';
import type { Gaze, Shape, Spot3 } from '../cast';

/** 脖子先轉一部分，頭再轉剩下的，看起來才自然 */
const NECK_SHARE = 0.4;
/** 眼珠最多轉多少 */
const EYE_LIMIT = 0.26;
/** 眼睛上下轉得比左右少，不然只剩眼白 */
const EYE_TILT = 0.45;
const AHEAD = new THREE.Vector3(0, 0, 1);

interface Mouth {
  readonly influences: number[];
  readonly at: Readonly<Record<string, number>>;
}

/** 把心情變成臉：表情、轉頭、眼睛看哪裡 */
export class Face {
  private readonly mouths: readonly Mouth[];
  private readonly neck: THREE.Object3D | undefined;
  private readonly head: THREE.Object3D | undefined;
  private readonly eyes: readonly THREE.Object3D[];

  constructor(
    private readonly body: THREE.Object3D,
    meshes: readonly THREE.SkinnedMesh[],
  ) {
    this.mouths = meshes.flatMap(({ morphTargetInfluences, morphTargetDictionary }) => {
      if (!morphTargetInfluences || !morphTargetDictionary) return [];
      return [{ influences: morphTargetInfluences, at: morphTargetDictionary }];
    });
    this.neck = body.getObjectByName('neck');
    this.head = body.getObjectByName('head');
    this.eyes = ['eyeL', 'eyeR'].flatMap((name) => body.getObjectByName(name) ?? []);
  }

  /** 頭在世界的哪裡 */
  get place(): THREE.Vector3 {
    return this.head?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
  }

  show(shapes: Readonly<Partial<Record<Shape, number>>>): void {
    for (const { influences, at } of this.mouths)
      for (const [shape, amount] of Object.entries(shapes)) {
        const i = at[shape];
        if (i !== undefined) influences[i] = amount;
      }
  }

  /** 動作播完這一格以後，再把頭轉過去；眼睛看著 focus */
  look({ yaw, pitch, will }: Gaze, focus: Spot3): void {
    this.body.updateWorldMatrix(true, true);
    const facing = this.body.getWorldQuaternion(new THREE.Quaternion());
    const goal = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    ).applyQuaternion(facing);
    if (will > 0.01) {
      this.aim(this.neck, goal, will * NECK_SHARE);
      this.aim(this.head, goal, will);
    }
    for (const eye of this.eyes) this.roll(eye, focus);
  }

  /** 把一個關節往 goal 的方向轉，share 是轉多少 */
  private aim(bone: THREE.Object3D | undefined, goal: THREE.Vector3, share: number): void {
    if (!bone?.parent) return;
    const now = bone.getWorldQuaternion(new THREE.Quaternion());
    const seen = AHEAD.clone().applyQuaternion(now);
    const turn = new THREE.Quaternion().setFromUnitVectors(seen, goal);
    const part = new THREE.Quaternion().slerp(turn, share);
    const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(parent.invert().multiply(part).multiply(now));
    bone.updateWorldMatrix(false, true);
  }

  private roll(eye: THREE.Object3D, { x, y, z }: Spot3): void {
    if (!eye.parent) return;
    const toward = eye.parent.worldToLocal(new THREE.Vector3(x, y, z)).sub(eye.position);
    toward.y *= EYE_TILT;
    const turn = new THREE.Quaternion().setFromUnitVectors(AHEAD, toward.normalize());
    const angle = 2 * Math.acos(Math.min(1, Math.abs(turn.w)));
    eye.quaternion.identity().slerp(turn, Math.min(1, EYE_LIMIT / Math.max(angle, EYE_LIMIT)));
  }
}
