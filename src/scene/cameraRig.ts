import * as THREE from 'three';
import type { Insets, ViewMode } from './view';
import { EYE, frameView, radians } from './view';
import { Walker } from './walker';

const NONE: Insets = { top: 0, bottom: 0 };
/** 還能往上、往下、往旁邊轉多少 */
const REACH = {
  title: { up: 0.1, down: 0.1, side: 0.6 },
  seat: { up: 0.9, down: 0.3, side: 2.4 },
  walk: { up: 1.1, down: 1, side: Infinity },
} as const;
/** 說話時臉放在畫面上半部，下面留給選項 */
const LOW = 0.32;
/** 站起來要幾秒，那段時間動多慢 */
const RISE = 1.4;
const PACE = { rising: 2.8, walking: 7 } as const;
const SOFA_YAW = radians(-80);

/** 眼睛：坐著轉頭，或站起來走動 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.4, 70);
  readonly walker = new Walker();
  private mode: ViewMode = 'title';
  private size = { width: 1, height: 1 };
  private insets = NONE;
  private framing = frameView('title', this.size, NONE);
  private yaw = 0;
  private tilt = 0;
  private push = { ahead: 0, aside: 0 };
  /** 正在站起來或坐下：慢慢來，不要瞬間移動 */
  private rising = 0;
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
    if (mode === 'walk') this.walker.stand();
    else this.walker.sit();
    if (mode !== this.mode) this.rising = RISE;
    this.mode = mode;
    this.push = { ahead: 0, aside: 0 };
    // 走一圈回來，轉最近的方向就好，不要整個人繞回去
    this.now.yaw = THREE.MathUtils.euclideanModulo(this.now.yaw + Math.PI, Math.PI * 2) - Math.PI;
    this.yaw = 0;
    this.tilt = 0;
    this.frame();
  }

  /** 搖桿：ahead 往前、aside 往右，-1 到 1 */
  steer(ahead: number, aside: number): void {
    this.push = { ahead, aside };
  }

  restOnSofa(): void {
    this.walker.restOnSofa();
    this.yaw = SOFA_YAW;
    this.now.yaw = THREE.MathUtils.euclideanModulo(this.now.yaw + Math.PI, Math.PI * 2) - Math.PI;
    this.tilt = 0;
  }

  /** 轉過去看著某個點，跟人說話時用 */
  face(x: number, y: number, z: number): void {
    const { at, height } = this.walker;
    const [dx, dz] = [x - at.x, z - at.z];
    const turn = Math.atan2(-dx, -dz) - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
    const pitch = Math.atan2(y - height, Math.hypot(dx, dz)) - LOW * this.framing.spread;
    const { up, down } = REACH[this.mode];
    this.tilt = THREE.MathUtils.clamp(pitch - this.framing.pitch, -down, up);
  }

  /** 手指拖多少，畫面就跟著移多少 */
  drag(dx: number, dy: number): void {
    const { up, down, side } = REACH[this.mode];
    const perPixel = (2 * this.framing.spread) / this.size.height;
    const clamp = THREE.MathUtils.clamp;
    this.yaw = clamp(this.yaw + dx * perPixel, -side, side);
    this.tilt = clamp(this.tilt + dy * perPixel, -down, up);
  }

  update(dt: number): void {
    const { now, framing, camera, walker } = this;
    if (this.mode === 'walk') walker.step(this.push.ahead, this.push.aside, now.yaw, dt);
    this.rising = Math.max(0, this.rising - dt);
    const ease = 1 - Math.exp(-dt * (this.rising > 0 ? PACE.rising : PACE.walking));
    now.yaw += (this.yaw - now.yaw) * ease;
    now.pitch += (framing.pitch + this.tilt - now.pitch) * ease;
    now.spread += (framing.spread - now.spread) * ease;
    const { x, z } = walker.at;
    camera.position.lerp(new THREE.Vector3(x, walker.height, z), ease);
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
