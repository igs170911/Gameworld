import * as THREE from 'three';
import { Closeup, LEVEL } from './closeup';
import { roomBehind } from './follow';
import { lookout } from './pond';
import type { Spot } from './terrain';
import type { Insets, ViewMode } from './view';
import { EYE, frameView, radians } from './view';
import { Trail } from './trail';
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
/** 手在拖的時候鏡頭跟得緊一點，才不會覺得慢半拍 */
const GRIP = 22;
/** 鏡頭能拉近、拉遠幾倍 */
const ZOOM = { near: 0.55, far: 1.8 } as const;
/** 跑起來視野變寬一點，比較有速度感 */
const RUSH = { wider: 0.1, full: 23 } as const;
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
  /** 瞄準時拉近 */
  private readonly closeup = new Closeup();
  private mode: ViewMode = 'title';
  private size = { width: 1, height: 1 };
  private insets = NONE;
  private framing = frameView('title', this.size, NONE);
  private yaw = 0;
  private tilt = 0;
  private push = { ahead: 0, aside: 0 };
  private readonly trail = new Trail();
  private zoomed = 1;
  /** 手還在拖，剩幾秒 */
  private dragging = 0;
  /** 正在站起來或坐下：慢慢來，不要瞬間移動 */
  private rising = 0;
  private readonly now = {
    yaw: 0,
    pitch: this.framing.pitch,
    spread: this.framing.spread,
    behind: 0,
    zoom: 1,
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

  /** 舉起來瞄準：貼近肩膀，從右邊或左邊看；null 是放下來 */
  aim(side: 1 | -1 | null): void {
    const { closeup } = this;
    if (side !== null && !closeup.on) this.tilt = LEVEL - this.framing.pitch;
    closeup.on = side !== null;
    closeup.side = side ?? closeup.side;
  }

  /** 現在往哪裡看 */
  get gaze(): { readonly pitch: number; readonly yaw: number } {
    return { pitch: this.now.pitch, yaw: this.now.yaw };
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
    this.trail.touch();
    this.dragging = 0.12;
  }

  /** 手還在拖 */
  get held(): boolean {
    return this.dragging > 0;
  }

  /** 自己慢慢轉過去：從現在的角度再轉多少 */
  pan(yaw: number, tilt: number): void {
    this.yaw = this.now.yaw + yaw;
    this.tilt = this.now.pitch + tilt - this.framing.pitch;
  }

  /** 兩指捏、滾輪：拉近拉遠 */
  zoom(times: number): void {
    this.zoomed = THREE.MathUtils.clamp(this.zoomed * times, ZOOM.near, ZOOM.far);
  }

  update(dt: number): void {
    const { now, framing, camera, walker } = this;
    if (this.mode === 'walk' && !this.frozen)
      walker.step(this.push.ahead, this.push.aside, now.yaw, dt);
    if (this.mode === 'walk' && !this.closeup.on) this.settle(dt);
    this.rising = Math.max(0, this.rising - dt);
    const ease = 1 - Math.exp(-dt * (this.rising > 0 ? PACE.rising : PACE.walking));
    this.dragging = Math.max(0, this.dragging - dt);
    this.closeup.update(dt);
    const turn = this.dragging > 0 ? 1 - Math.exp(-dt * GRIP) : ease;
    now.yaw += (this.yaw - now.yaw) * turn;
    now.pitch += (framing.pitch + this.tilt - now.pitch) * turn;
    const rush = 1 + (RUSH.wider * Math.min(RUSH.full, walker.speed)) / RUSH.full;
    now.spread += (framing.spread * rush * this.closeup.spread - now.spread) * ease * 0.6;
    now.zoom += (this.zoomed - now.zoom) * ease;
    now.head.lerp(new THREE.Vector3(walker.at.x, walker.head, walker.at.z), ease);
    now.behind += ((this.mode === 'walk' ? 1 : 0) - now.behind) * ease;
    camera.rotation.set(now.pitch, now.yaw, 0);
    now.tight += (this.crowding() * now.behind - now.tight) * ease;
    camera.rotation.x -= CROWDED.bow * now.tight * (1 - this.closeup.share);
    this.stepBack(now.behind);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(now.spread));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** 走著走著、騎著騎著，鏡頭自己慢慢轉到後面 */
  private settle(dt: number): void {
    const { heading, speed, mount } = this.walker;
    const { turn, keep } = this.trail.follow(
      this.yaw,
      { heading, speed, riding: mount !== null },
      dt,
    );
    this.yaw += turn;
    this.tilt *= keep;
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
    const back = new THREE.Vector3(0, 0, 1).applyEuler(camera.rotation);
    const { mount } = this.walker;
    const { skin } = BEHIND;
    // 車子比人大，退遠一點，也不用偏到旁邊
    const { distance, shoulder } = mount
      ? { distance: mount.distance * now.zoom, shoulder: 0 }
      : this.closeup.stand(BEHIND.distance * now.zoom, BEHIND.shoulder);
    const right = new THREE.Vector3(Math.sign(shoulder), 0, 0).applyEuler(camera.rotation);
    const aside = roomBehind(now.head, right, Math.abs(shoulder) * share);
    const start = now.head.clone().addScaledVector(right, aside);
    start.y += this.closeup.lift;
    start.y += roomBehind(start, UP, CROWDED.lift * now.tight * (1 - this.closeup.share));
    const away = distance * share;
    const far = Math.max(0, roomBehind(start, back, away + skin) - skin * share);
    camera.position.copy(start).addScaledVector(back, far);
    camera.position.y = Math.max(camera.position.y, lookout(camera.position));
  }

  private frame(): void {
    const { width, height } = this.size;
    this.framing = frameView(this.mode, this.size, this.insets);
    const { top, bottom } = this.mode === 'seat' ? this.insets : NONE;
    this.camera.setViewOffset(width, height, 0, (bottom - top) / 2, width, height);
  }
}
