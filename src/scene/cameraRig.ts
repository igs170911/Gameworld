import * as THREE from 'three';

export type ViewMode = 'title' | 'seat' | 'room';

/** 上下被操作介面蓋住的高度 */
export interface Insets {
  readonly top: number;
  readonly bottom: number;
}

const halfTan = (fov: number): number => Math.tan(THREE.MathUtils.degToRad(fov / 2));
const TABLE_VIEW = { width: 9.6, height: 10.8 };
const VIEWS = {
  seat: {
    polar: 0.74,
    target: new THREE.Vector3(0, 0.5, -0.75),
    azimuth: 0.4,
    tilt: [0.3, 1.05],
    fov: 36,
  },
  title: {
    polar: 1.18,
    target: new THREE.Vector3(0, 0.2, -3.2),
    azimuth: 0.4,
    tilt: [0.8, 1.3],
    fov: 36,
  },
  room: {
    polar: 1.2,
    target: new THREE.Vector3(0, -0.6, -3.5),
    azimuth: 0.75,
    tilt: [0.85, 1.36],
    fov: 62,
  },
} as const;
/** 橫拿手機很矮，只顧牌桌，人頭被切到沒關係 */
const SHORT = { free: 300, height: 7.6 };
const ROOM_WIDTH = 13;
const ROOM_REACH = 26;
const DRAG_SPEED = 0.005;

/** 坐在位子上看牌桌，或拉遠看整間客廳；拖曳可以轉頭 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(VIEWS.title.fov, 1, 0.5, 90);
  private mode: ViewMode = 'title';
  private size = { width: 1, height: 1 };
  private insets: Insets = { top: 0, bottom: 0 };
  private azimuth = 0;
  private polar: number = VIEWS.title.polar;
  private radius = 24;
  private readonly now = { azimuth: 0, polar: 1.1, radius: 27, target: VIEWS.title.target.clone() };

  resize(width: number, height: number, insets: Insets): void {
    this.size = { width, height };
    this.insets = insets;
    this.camera.aspect = width / height;
    this.frame();
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    this.azimuth = 0;
    this.polar = VIEWS[mode].polar;
    this.frame();
  }

  drag(dx: number, dy: number): void {
    const view = VIEWS[this.mode];
    const clamp = THREE.MathUtils.clamp;
    this.azimuth = clamp(this.azimuth - dx * DRAG_SPEED, -view.azimuth, view.azimuth);
    this.polar = clamp(this.polar - dy * DRAG_SPEED, view.tilt[0], view.tilt[1]);
  }

  update(dt: number): void {
    const ease = 1 - Math.exp(-dt * 4);
    const { now } = this;
    now.azimuth += (this.azimuth - now.azimuth) * ease;
    now.polar += (this.polar - now.polar) * ease;
    now.radius += (this.radius - now.radius) * ease;
    this.camera.fov += (VIEWS[this.mode].fov - this.camera.fov) * ease;
    this.camera.updateProjectionMatrix();
    now.target.lerp(VIEWS[this.mode].target, ease);
    this.camera.position.setFromSphericalCoords(now.radius, now.polar, now.azimuth).add(now.target);
    this.camera.lookAt(now.target);
  }

  /** 決定要離多遠，才能讓整張桌子剛好塞進沒被擋住的範圍 */
  private frame(): void {
    const { width, height } = this.size;
    const inset = this.mode === 'seat' ? this.insets : { top: 0, bottom: 0 };
    const half = halfTan(VIEWS[this.mode].fov);
    const free = Math.max(120, height - inset.top - inset.bottom);
    const span = free < SHORT.free ? SHORT.height : TABLE_VIEW.height;
    const byHeight = span / 2 / (half * (free / height));
    const byWidth = TABLE_VIEW.width / 2 / (half * this.camera.aspect);
    const roomRadius = ROOM_WIDTH / 2 / (half * Math.min(1.1, this.camera.aspect));
    this.radius =
      this.mode === 'seat'
        ? Math.max(byHeight, byWidth)
        : Math.min(this.mode === 'room' ? 23 : ROOM_REACH, roomRadius);
    this.camera.setViewOffset(width, height, 0, (inset.bottom - inset.top) / 2, width, height);
  }
}
