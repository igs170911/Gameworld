import * as THREE from 'three';
import { DEFAULT_RULES, KINDS } from '../rules/config';
import type { CardId, Game, Seat } from '../rules/types';
import { Atmosphere } from './atmosphere';
import { CameraRig } from './cameraRig';
import { CardField } from './cardField';
import type { Mood } from './cast';
import { nearestPerson } from './nearby';
import { Confetti } from './celebration';
import type { HandArea } from './handLayout';
import { HandView } from './handView';
import type { Home } from './home';
import type { Pose } from './layout';
import { layoutTable } from './layout';
import { addLights } from './lights';
import type { Aim } from './presence';
import { Presence, REACH } from './presence';
import { Quality } from './quality';
import type { Touch } from './things';
import { thingOf } from './things';
import { Toys } from './toys';
import type { Insets, ViewMode } from './view';

const DECK: Pose = { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: 0.95 };
const MAX_DT = 0.05;
const TAG_HEIGHT = 2.9;

/** 點到什麼：家裡的東西、某個人、別人的牌，或走過去的地板 */
export type Tap = Touch | { readonly thing: 'person'; readonly seat: Seat } | { thing: 'peek' };
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  /** 在鏡頭後面，看不到 */
  readonly behind: boolean;
}

/** 整個 3D 畫面。只吃牌局狀態，不會自己改牌局 */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly table: CardField;
  private readonly hand: HandView;
  private readonly toys: Toys;
  private readonly confetti = new Confetti();
  private readonly atmosphere = new Atmosphere();
  private readonly clock = new THREE.Timer();
  private readonly ray = new THREE.Raycaster();
  /** 走動時的你 */
  readonly me: Presence;
  private secrets: ReadonlySet<CardId> = new Set();
  private showHand = false;

  constructor(
    canvas: HTMLCanvasElement,
    atlas: HTMLCanvasElement,
    private readonly home: Home,
  ) {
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
    this.toys = new Toys(home);
    this.me = new Presence(this.scene, this.rig, home);
    this.scene.add(home.group, this.table.mesh, this.confetti.group, this.toys.fireworks.points);
    this.scene.add(this.atmosphere.group);
  }

  /** 換到新的牌局狀態；fresh 代表剛發牌，整副牌從桌子中間發出去 */
  sync(game: Game, fresh: boolean): void {
    const poses = layoutTable(game);
    const hidden = game.phase.name === 'over' ? [] : game.players.slice(1).flatMap((p) => p.hand);
    this.secrets = new Set(hidden);
    this.table.conceal(this.secrets);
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

  steer(ahead: number, aside: number): void {
    this.rig.steer(ahead, aside);
  }

  resize(width: number, height: number, insets: Insets): void {
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height, insets);
    this.hand.resize(width, height);
  }

  /** 某個人頭頂在畫面上的位置，0 到 1，放名牌和對話泡泡 */
  tagPoint(seat: Seat): ScreenPoint {
    const spot = this.home.actors.find((actor) => actor.seat === seat)?.neck;
    const point = new THREE.Vector3(spot?.x, (spot?.y ?? 0) + TAG_HEIGHT, spot?.z);
    point.project(this.rig.camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2, behind: point.z > 1 };
  }

  feel(seat: Seat, mood: Mood, seconds?: number): void {
    this.home.actors.find((actor) => actor.seat === seat)?.feel(mood, seconds);
  }

  talk(seat: Seat, seconds: number): void {
    this.home.actors.find((actor) => actor.seat === seat)?.talk(seconds);
  }

  /** 這個畫面位置是什麼；x 和 y 是 0 到 1 */
  aim(x: number, y: number): Aim | null {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.rig.camera);
    const solid = this.home.hit(this.ray);
    return solid && { part: solid.object.name, x: solid.point.x, z: solid.point.z };
  }

  /** 點畫面；x 和 y 是 0 到 1 */
  tap(x: number, y: number): Tap | null {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.rig.camera);
    const solid = this.home.hit(this.ray);
    const card = this.cardAhead(solid?.distance ?? Infinity);
    if (card !== null) return this.secrets.has(card) ? { thing: 'peek' } : null;
    if (!solid) return null;
    return this.reach(solid.object.name);
  }

  /** 這個零件是哪個家人；不是人就是 null */
  seatOf(part: string): Seat | null {
    return this.home.actors.find((actor) => actor.name === part)?.seat ?? null;
  }

  /** 碰到某個零件：人就找他說話，東西就摸一下 */
  reach(part: string): Tap | null {
    const seat = this.seatOf(part);
    return seat === null ? this.touch(part) : { thing: 'person', seat };
  }

  /** 視線最先碰到的牌；被別的東西擋住就不算 */
  private cardAhead(limit: number): CardId | null {
    this.table.mesh.computeBoundingSphere();
    const card = this.ray.intersectObject(this.table.mesh)[0];
    return card && card.distance < limit ? (card.instanceId ?? null) : null;
  }

  /** 摸某個零件 */
  private touch(part: string): Touch | null {
    const touched = this.toys.touch(part, this.rig.head);
    if (touched?.thing === 'sofa') this.me.rest();
    return touched;
  }

  /** 你是不是在這個人背後 */
  behind(seat: Seat): boolean {
    const actor = this.home.actors.find((a) => a.seat === seat);
    return actor !== undefined && this.me.behind(actor);
  }

  /** 跟這個人說話時看著他；坐著打牌就不轉頭 */
  face(seat: Seat): void {
    const actor = this.home.actors.find((a) => a.seat === seat);
    if (!actor) return;
    this.rig.face(actor.neck.x, actor.neck.y, actor.neck.z);
    this.rig.walker.turnTo(actor.neck);
  }

  /** 手摸得到的東西：先看正前方，再看旁邊有沒有人。給走路時的按鈕用 */
  inReach(): string | null {
    this.ray.setFromCamera(new THREE.Vector2(0, -0.1), this.rig.camera);
    const solid = this.home.hit(this.ray);
    const { name } = solid?.object ?? {};
    const { x, z } = this.rig.walker.at;
    const away = solid ? Math.hypot(solid.point.x - x, solid.point.z - z) : Infinity;
    if (name !== undefined && away < REACH && (thingOf(name) || this.seatOf(name) !== null))
      return name;
    return nearestPerson(this.home.actors, { x, z, yaw: this.rig.walker.heading + Math.PI });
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

  /** 家人看著走動的你；你坐著、或蹲在背後就沒發現 */
  watch(walking: boolean): void {
    for (const actor of this.home.actors) {
      const sneaking = this.me.posture === 'crouch' && this.me.behind(actor);
      actor.lookAt(walking && !sneaking ? this.rig.head : null);
    }
  }

  private animate(time: number, dt: number): void {
    this.rig.update(dt);
    this.me.update(dt);
    this.table.update(dt);
    this.hand.update(dt);
    this.confetti.update(dt);
    this.home.update(time, dt);
    this.toys.update(time, dt);
    this.atmosphere.update(time);
  }
}
