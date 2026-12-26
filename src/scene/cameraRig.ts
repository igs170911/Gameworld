import * as THREE from 'three';
import type { Framing, Insets, ViewMode } from './view';
import { EYE, frameView } from './view';

const NONE: Insets = { top: 0, bottom: 0 };

/** 坐在位子上轉頭看牌桌和客廳；眼睛的位置不動 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 60);
  private mode: ViewMode = 'title';
  private size = { width: 1, height: 1 };
  private insets = NONE;
  private framing: Framing = frameView('title', this.size, NONE);
  private yaw = 0;
  private tilt = 0;
  private readonly now = { yaw: 0, pitch: this.framing.pitch, spread: this.framing.spread };

  constructor() {
    this.camera.position.set(...EYE);
    this.camera.rotation.order = 'YXZ';
  }

  resize(width: number, height: number, insets: Insets): void {
    this.size = { width, height };
    this.insets = insets;
    this.camera.aspect = width / height;
    this.frame();
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    this.yaw = 0;
    this.tilt = 0;
    this.frame();
  }

  /** 手指拖多少，畫面就跟著移多少 */
  drag(dx: number, dy: number): void {
    const { yawLimit, up, down, spread } = this.framing;
    const perPixel = (2 * spread) / this.size.height;
    const clamp = THREE.MathUtils.clamp;
    this.yaw = clamp(this.yaw + dx * perPixel, -yawLimit, yawLimit);
    this.tilt = clamp(this.tilt + dy * perPixel, -down, up);
  }

  update(dt: number): void {
    const ease = 1 - Math.exp(-dt * 5);
    const { now, framing, camera } = this;
    now.yaw += (this.yaw - now.yaw) * ease;
    now.pitch += (framing.pitch + this.tilt - now.pitch) * ease;
    now.spread += (framing.spread - now.spread) * ease;
    camera.rotation.set(now.pitch, now.yaw, 0);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(now.spread));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  private frame(): void {
    const { width, height } = this.size;
    this.framing = frameView(this.mode, this.size, this.insets);
    const inset = this.mode === 'seat' ? this.insets : NONE;
    this.camera.setViewOffset(width, height, 0, (inset.bottom - inset.top) / 2, width, height);
  }
}
