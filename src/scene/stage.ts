import * as THREE from 'three';
import { DEFAULT_RULES, KINDS } from '../rules/config';
import type { CardId, Game, Seat } from '../rules/types';
import { CameraRig } from './cameraRig';
import { CardField } from './cardField';
import { Quality } from './quality';
import { Confetti } from './celebration';
import { Faces, headAt, HEAD_SIZE, HEADS } from './faces';
import type { HandArea } from './handLayout';
import { HandView } from './handView';
import type { Pose } from './layout';
import { layoutTable } from './layout';
import type { Pictures } from './panorama';
import { Panorama } from './panorama';
import { buildTabletop } from './tabletop';
import type { Insets, ViewMode } from './view';
import { anglesOf, direction, EYE } from './view';

const DECK: Pose = { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: 0.95 };
const MAX_DT = 0.05;
const WINNER_SMILE = 8;

function addLights(scene: THREE.Scene): THREE.Light {
  const lamp = new THREE.SpotLight('#ffe3bd', 620, 60, 0.5, 0.5);
  // 跟環景圖裡的主燈同一個位置，影子方向才會一致
  lamp.position.set(3.8, 17.2, 2.5);
  lamp.target.position.set(0, 0, -1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 40;
  scene.add(lamp, lamp.target, new THREE.HemisphereLight('#ffeed6', '#8a3a28', 1.5));
  return lamp;
}

/** 整個 3D 畫面。只吃牌局狀態，不會自己改牌局 */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly table: CardField;
  private readonly hand: HandView;
  private readonly faces = new Faces();
  private readonly room: Panorama;
  private readonly confetti = new Confetti();
  private readonly clock = new THREE.Timer();
  private showHand = false;

  constructor(canvas: HTMLCanvasElement, atlas: HTMLCanvasElement, pictures: Pictures) {
    const cardCount = DEFAULT_RULES.copies * KINDS;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.autoClear = false;
    this.quality = new Quality(this.renderer, addLights(this.scene));
    const map = new THREE.CanvasTexture(atlas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    this.table = new CardField(map, cardCount);
    this.hand = new HandView(map, cardCount);
    this.room = new Panorama(pictures, this.faces);
    this.scene.add(this.room.mesh, buildTabletop(), this.table.mesh, this.confetti.group);
  }

  /** 換到新的牌局狀態；fresh 代表剛發牌，整副牌從桌子中間發出去 */
  sync(game: Game, fresh: boolean): void {
    const poses = layoutTable(game);
    if (game.phase.name === 'over' && game.phase.result.winner !== null)
      this.faces.cheer(game.phase.result.winner, WINNER_SMILE);
    if (fresh)
      this.table.moveTo(poses, { duration: 0.5, stagger: 0.007, arc: 0.12, startAt: DECK });
    else this.table.moveTo(poses, { duration: 0.42, arc: 0.18 });
  }

  setHand(cards: readonly CardId[], area: HandArea, top: number, selected: CardId | null): void {
    this.hand.show(cards, area, top, selected);
  }

  setHandVisible(visible: boolean): void {
    this.showHand = visible;
  }

  celebrate(): void {
    this.confetti.start();
  }

  setMode(mode: ViewMode): void {
    this.rig.setMode(mode);
  }

  drag(dx: number, dy: number): void {
    this.rig.drag(dx, dy);
  }

  resize(width: number, height: number, insets: Insets): void {
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height, insets);
    this.hand.resize(width, height);
  }

  /** 名牌在畫面上的位置，0 到 1 */
  tagPoint(seat: Seat): { x: number; y: number } {
    const head = HEADS[seat - 1] ?? HEADS[1];
    const above = direction(head.lon, head.lat + HEAD_SIZE.height * 0.42);
    const point = new THREE.Vector3(...above).add(new THREE.Vector3(...EYE));
    point.project(this.rig.camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
  }

  /** 讓某個人笑一下 */
  cheer(seat: Seat): void {
    this.faces.cheer(seat);
  }

  /** 點一下場景，x 和 y 是 0 到 1；點到人，他會對你笑，並回傳 true */
  tap(x: number, y: number): boolean {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.rig.camera);
    const { x: dx, y: dy, z: dz } = ray.ray.direction;
    const seat = headAt(...anglesOf([dx, dy, dz]));
    if (seat !== null) this.faces.cheer(seat);
    return seat !== null;
  }

  render(milliseconds: number): void {
    this.clock.update(milliseconds);
    const dt = Math.min(MAX_DT, this.clock.getDelta());
    this.quality.measure(this.clock.getDelta());
    this.animate(this.clock.getElapsed(), dt);
    this.renderer.clear();
    this.renderer.render(this.scene, this.rig.camera);
    if (!this.showHand) return;
    this.renderer.clearDepth();
    this.renderer.render(this.hand.scene, this.hand.camera);
  }

  private animate(time: number, dt: number): void {
    this.rig.update(dt);
    this.table.update(dt);
    this.hand.update(dt);
    this.confetti.update(dt);
    this.faces.update(time, dt);
    this.room.update(time);
  }
}
