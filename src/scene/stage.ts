import * as THREE from 'three';
import { DEFAULT_RULES, KINDS } from '../rules/config';
import type { CardId, Game, Seat } from '../rules/types';
import { Atmosphere } from './atmosphere';
import { CameraRig } from './cameraRig';
import { CardField } from './cardField';
import type { Mood } from './cast';
import { Confetti } from './celebration';
import type { HandArea } from './handLayout';
import { HandView } from './handView';
import type { Home } from './home';
import type { Pose } from './layout';
import { layoutTable, scatter } from './layout';
import { addLights } from './lights';
import { Presence } from './presence';
import { Quality } from './quality';
import { Scuffle } from './scuffle';
import { Sight } from './sight';
import type { Touch } from './things';
import { Toys } from './toys';
import type { Insets, ViewMode } from './view';

const DECK: Pose = { at: [0, 0.6, 0], turn: [Math.PI / 2, 0, 0], scale: 0.95 };
const MAX_DT = 0.05;

/** 點到什麼：家裡的東西、某個人、別人的牌，或走過去的地板 */
export type Tap = Touch | { readonly thing: 'person'; readonly seat: Seat } | { thing: 'peek' };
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
  /** 畫面上點到什麼 */
  readonly sight: Sight;
  /** 打架、拿東西、丟東西 */
  readonly scuffle: Scuffle;
  private game: Game | null = null;
  private away: ReadonlySet<Seat> = new Set();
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
    this.scuffle = new Scuffle(home, this.me);
    this.sight = new Sight(this.rig.camera, home, this.table);
    this.scene.add(this.atmosphere.group, this.scuffle.group);
  }

  /** 換到新的牌局狀態；fresh 代表剛發牌，整副牌從桌子中間發出去 */
  sync(game: Game, fresh: boolean): void {
    this.game = game;
    const poses = layoutTable(game, this.away);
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

  feel(seat: Seat, mood: Mood, seconds?: number): void {
    this.home.actors.find((actor) => actor.seat === seat)?.feel(mood, seconds);
  }

  talk(seat: Seat, seconds: number): void {
    this.home.actors.find((actor) => actor.seat === seat)?.talk(seconds);
  }

  /** 點畫面；x 和 y 是 0 到 1 */
  tap(x: number, y: number): Tap | null {
    const card = this.sight.card(x, y);
    if (card !== null) return this.secrets.has(card) ? { thing: 'peek' } : null;
    const solid = this.sight.aim(x, y);
    return solid && this.reach(solid.part);
  }

  /** 碰到某個零件：人就找他說話，東西就摸一下 */
  reach(part: string): Tap | null {
    const seat = this.sight.seatOf(part);
    return seat === null ? this.touch(part) : { thing: 'person', seat };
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
    const { x, y, z } = actor.whereabouts;
    this.rig.face(x, y, z);
    this.rig.walker.turnTo({ x, z });
  }

  /** 走動時面前摸得到什麼 */
  inReach(): string | null {
    return this.sight.inReach(this.rig.walker);
  }

  /** 掀桌：牌飛得到處都是，桌上的東西跟著遭殃 */
  flip(): void {
    this.scuffle.flip();
    if (this.game) this.table.moveTo(scatter(this.game), { duration: 0.9, arc: 0.5 });
  }

  /** 畫一格；回傳過了幾秒 */
  render(milliseconds: number): number {
    this.clock.update(milliseconds);
    const dt = Math.min(MAX_DT, this.clock.getDelta());
    this.quality.measure(this.clock.getDelta());
    this.animate(this.clock.getElapsed(), dt);
    this.renderer.clear();
    this.renderer.render(this.scene, this.rig.camera);
    if (!this.showHand) return dt;
    this.renderer.clearDepth();
    this.renderer.render(this.hand.scene, this.hand.camera);
    return dt;
  }

  /** 家人看著走動的你；你坐著、或蹲在背後就沒發現 */
  watch(walking: boolean): void {
    for (const actor of this.home.actors) {
      const sneaking = this.me.posture === 'crouch' && this.me.behind(actor);
      actor.lookAt(walking && !sneaking ? this.rig.head : null);
    }
  }

  /** 有人離開位子或坐回來，手牌就放下或拿起來 */
  private seatEveryone(): void {
    const { away, game } = this;
    const up = this.scuffle.folk.filter(({ temper }) => !temper.seated);
    if (up.length === away.size && up.every(({ actor }) => away.has(actor.seat))) return;
    this.away = new Set(up.map(({ actor }) => actor.seat));
    if (game) this.sync(game, false);
  }

  /** 開始玩了再下載你和站起來的家人 */
  async invite(): Promise<void> {
    await this.scuffle.gather(await this.me.invite());
  }

  private animate(time: number, dt: number): void {
    this.rig.update(dt);
    this.me.update(dt);
    this.scuffle.update(dt);
    this.seatEveryone();
    this.table.update(dt);
    this.hand.update(dt);
    this.confetti.update(dt);
    this.home.update(time, dt);
    this.toys.update(time, dt);
    this.atmosphere.update(time);
  }
}
