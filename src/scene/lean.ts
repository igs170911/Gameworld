import * as THREE from 'three';

/** 彎下去、抬起來多快 */
const EASE = 5;

export interface View {
  readonly eye: THREE.Vector3;
  readonly look: THREE.Vector3;
}

/** 湊近看一樣東西：鏡頭離開原本的位置，看完再回來 */
export class Lean {
  /** 正在看什麼；null 是沒有 */
  view: View | null = null;
  private last: View | null = null;
  private share = 0;
  private readonly aim = new THREE.PerspectiveCamera();

  /** 有沒有靠過去；走動的鏡頭算完以後才叫 */
  apply(camera: THREE.PerspectiveCamera, dt: number): void {
    this.last = this.view ?? this.last;
    this.share += (Number(this.view !== null) - this.share) * (1 - Math.exp(-dt * EASE));
    if (!this.last || this.share < 0.002) return;
    this.aim.position.copy(this.last.eye);
    this.aim.lookAt(this.last.look);
    camera.position.lerp(this.aim.position, this.share);
    camera.quaternion.slerp(this.aim.quaternion, this.share);
    camera.updateMatrixWorld();
  }
}
