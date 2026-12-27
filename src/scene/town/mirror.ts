import * as THREE from 'three';
import { FLOOR } from './ground';
import type { Weather } from './surface';

/** 倒影不用畫得很清楚，濕地本來就糊 */
const SCALE = 0.4;
const UP = new THREE.Vector3(0, 1, 0);
const TO_PICTURE = new THREE.Matrix4().set(
  ...([0.5, 0, 0, 0.5] as const),
  ...([0, 0.5, 0, 0.5] as const),
  ...([0, 0, 0.5, 0.5] as const),
  ...([0, 0, 0, 1] as const),
);

/** 濕路面的倒影：從地底下往上再看一次整條街 */
export class Mirror {
  private readonly eye = new THREE.PerspectiveCamera();
  private readonly target = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  private readonly size = new THREE.Vector2();

  constructor(private readonly weather: Weather) {}

  /** 正在畫的圖不能同時拿來看，畫的時候先收起來 */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { mirror, mirrored, mirrorMatrix } = this.weather;
    renderer.getDrawingBufferSize(this.size).multiplyScalar(SCALE).floor();
    this.target.setSize(this.size.x, this.size.y);
    this.look(camera);
    [mirror.value, mirrored.value] = [null, 0];
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.eye);
    renderer.setRenderTarget(null);
    [mirror.value, mirrored.value] = [this.target.texture, 1];
    mirrorMatrix.value
      .copy(TO_PICTURE)
      .multiply(this.eye.projectionMatrix)
      .multiply(this.eye.matrixWorldInverse);
  }

  /** 眼睛、看的方向和頭頂都上下顛倒 */
  private look(camera: THREE.PerspectiveCamera): void {
    camera.updateMatrixWorld();
    const { eye } = this;
    const place = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    const top = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    eye.position.set(place.x, 2 * FLOOR - place.y, place.z);
    eye.up.copy(top.reflect(UP));
    eye.lookAt(ahead.reflect(UP).add(eye.position));
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
  }
}
