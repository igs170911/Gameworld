import * as THREE from 'three';
import { roomBehind } from './follow';
import type { Spot } from './terrain';
import type { Insets, ViewMode } from './view';
import { EYE, frameView, radians } from './view';
import type { Mount } from './walker';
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
const LOOK_DOWN = -0.3;
/** 站著跟人說話時鏡頭轉到斜後方，才不會被自己的背擋住 */
const ASIDE = 0.75;
/** 站起來要幾秒，那段時間動多慢 */
const RISE = 1.4;
const PACE = { rising: 2.8, walking: 7 } as const;
/** 坐沙發時鏡頭在前面，看得到自己 */
const SOFA_YAW = radians(62);
/** 鏡頭多快轉到車子後面 */
const TRAIL = 1.6;
/** 走動時鏡頭離頭多遠、往右肩偏多少 */
const BEHIND = { distance: 15, shoulder: 2.4, skin: 0.4 } as const;
/** 背後沒地方退的時候，鏡頭升高、往下看，自己的背才不會擋住半個畫面 */
const CROWDED = { lift: 6.5, bow: 0.3 } as const;
const UP = new THREE.Vector3(0, 1, 0);

/** 眼睛：坐著轉頭，或站起來走動 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.4, 70);
  readonly walker = new Walker();
  /** 正在做要站好的動作 */
  frozen = false;
  private mode: ViewMode = 'title';
  private size = { width: 1, height: 1 };
  private insets = NONE;
  private framing = frameView('title', this.size, NONE);
  private yaw = 0;
  private tilt = 0;
  private push = { ahead: 0, aside: 0 };
  /** 正在站起來或坐下：慢慢來，不要瞬間移動 */
  private rising = 0;
  private readonly now = {
    yaw: 0,
    pitch: this.framing.pitch,
    spread: this.framing.spread,
    behind: 0,
    /** 背後有多擠，0 是很空 */
    tight: 0,
    head: new THREE.Vector3(...EYE),
  };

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

  /** 看得到多遠；外面很大，近的地方就不用太細 */
  see(far: number): void {
    this.camera.near = far > 1000 ? 1.5 : 0.4;
    this.camera.far = far;
  }

  /** 走進另一張地圖，馬上站好，不要從舊的位置滑過去 */
  arrive(spot: Spot, heading: number): void {
    const { walker, now } = this;
    walker.place(spot, heading);
    this.yaw = now.yaw = heading - Math.PI;
    this.tilt = 0;
    now.head.set(walker.at.x, walker.head, walker.at.z);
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
    const { at, head: height } = this.walker;
    const [dx, dz] = [x - at.x, z - at.z];
    const aside = this.mode === 'walk' ? ASIDE : 0;
    const turn = Math.atan2(-dx, -dz) + aside - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn));
    const pitch = Math.atan2(y - height, Math.hypot(dx, dz)) - LOW * this.framing.spread;
    const { up, down } = REACH[this.mode];
    // 鏡頭在身後，往下看太多會飛到天花板
    const level = this.mode === 'walk' ? Math.max(pitch, LOOK_DOWN) : pitch;
    this.tilt = THREE.MathUtils.clamp(level - this.framing.pitch, -down, up);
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
    if (this.mode === 'walk' && !this.frozen)
      walker.step(this.push.ahead, this.push.aside, now.yaw, dt);
    if (walker.mount) this.trail(walker.mount, dt);
    this.rising = Math.max(0, this.rising - dt);
    const ease = 1 - Math.exp(-dt * (this.rising > 0 ? PACE.rising : PACE.walking));
    now.yaw += (this.yaw - now.yaw) * ease;
    now.pitch += (framing.pitch + this.tilt - now.pitch) * ease;
    now.spread += (framing.spread - now.spread) * ease;
    now.head.lerp(new THREE.Vector3(walker.at.x, walker.head, walker.at.z), ease);
    now.behind += ((this.mode === 'walk' ? 1 : 0) - now.behind) * ease;
    camera.rotation.set(now.pitch, now.yaw, 0);
    now.tight += (this.crowding() * now.behind - now.tight) * ease;
    camera.rotation.x -= CROWDED.bow * now.tight;
    this.stepBack(now.behind);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(now.spread));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** 騎車、開車時鏡頭慢慢轉到車子後面 */
  private trail({ heading }: Mount, dt: number): void {
    const turn = heading - Math.PI - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * TRAIL));
  }

  /** 頭現在在哪：家人會看著這裡 */
  get head(): THREE.Vector3 {
    return this.now.head;
  }

  /** 背後的牆有多近 */
  private crowding(): number {
    if (this.walker.mount) return 0;
    const back = new THREE.Vector3(Math.sin(this.now.yaw), 0, Math.cos(this.now.yaw));
    return 1 - roomBehind(this.now.head, back, BEHIND.distance) / BEHIND.distance;
  }

  /** 鏡頭從頭的位置往後退，碰到牆就靠近一點 */
  private stepBack(share: number): void {
    const { camera, now } = this;
    const right = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
    const back = new THREE.Vector3(0, 0, 1).applyEuler(camera.rotation);
    const { mount } = this.walker;
    const { skin } = BEHIND;
    // 車子比人大，退遠一點，也不用偏到旁邊
    const { distance, shoulder } = mount ? { distance: mount.distance, shoulder: 0 } : BEHIND;
    const aside = roomBehind(now.head, right, shoulder * share);
    const start = now.head.clone().addScaledVector(right, aside);
    start.y += roomBehind(start, UP, CROWDED.lift * now.tight);
    const far = Math.max(0, roomBehind(start, back, distance * share + skin) - skin * share);
    camera.position.copy(start).addScaledVector(back, far);
  }

  private frame(): void {
    const { width, height } = this.size;
    this.framing = frameView(this.mode, this.size, this.insets);
    const inset = this.mode === 'seat' ? this.insets : NONE;
    this.camera.setViewOffset(width, height, 0, (inset.bottom - inset.top) / 2, width, height);
  }
}
