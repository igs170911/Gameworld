import * as THREE from 'three';
import type { Seat } from '../rules/types';
import type { Arsenal } from './arsenal';
import { Atmosphere } from './atmosphere';
import { CameraRig } from './cameraRig';
import type { Actor, Mood } from './cast';
import { Confetti } from './celebration';
import { gatherFamily } from './family';
import { Gallery } from './gallery';
import type { Home } from './home';
import { roomLights } from './lights';
import { Outing } from './outing';
import { Presence } from './presence';
import { Quality } from './quality';
import type { Fracas, Scuffle } from './scuffle';
import { Sight } from './sight';
import type { Tabletop } from './tabletop';
import type { Touch } from './things';
import { Toys } from './toys';
import type { Insets, ViewMode } from './view';

const MAX_DT = 0.05;
/** 你找路人說話，他最多站著等多久 */
const LISTEN = 12;
/** 多近才會注意到你 */
const NOTICE = 60;

/** 點到什麼：家裡的東西、某個人、別人的牌，或走過去的地板 */
export type Tap = Touch | { readonly thing: 'person'; readonly seat: Seat } | { thing: 'peek' };
/** 整個 3D 畫面：房間、人、鏡頭。桌上玩什麼由 tabletop 決定 */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quality: Quality;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly toys: Toys;
  private readonly confetti = new Confetti();
  private readonly atmosphere = new Atmosphere();
  private readonly clock = new THREE.Timer();
  /** 畫面上點到什麼 */
  readonly sight: Sight;
  /** 打起來的時候通知，在家在外面都一樣 */
  onFracas: (what: Fracas) => void = () => undefined;
  /** 家裡能飛的東西 */
  readonly arsenal: Arsenal;
  private readonly indoors: Scuffle;
  /** 坐著時看到的家人照片 */
  private readonly gallery = new Gallery();
  private away: ReadonlySet<Seat> = new Set();
  /** 走動時的你 */
  readonly me: Presence;
  /** 出門、回家 */
  readonly outing: Outing;
  private showHand = false;

  constructor(
    canvas: HTMLCanvasElement,
    home: Home,
    private readonly tabletop: Tabletop,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.autoClear = false;
    const lights = roomLights();
    this.quality = new Quality(this.renderer);
    this.quality.light(lights.lamp);
    this.toys = new Toys(home);
    this.me = new Presence(this.scene, this.rig, home);
    const { scuffle, arsenal } = gatherFamily(home, this.me);
    this.indoors = scuffle;
    this.arsenal = arsenal;
    this.sight = new Sight(this.rig.camera, home, tabletop);
    const indoors = [
      home.group,
      tabletop.board,
      this.confetti.group,
      this.toys.fireworks.points,
      this.atmosphere.group,
      scuffle.group,
      this.gallery.group,
      lights.group,
    ];
    this.scene.add(...indoors);
    const { scene, rig, me, sight } = this;
    const onFracas = (what: Fracas): void => {
      this.onFracas(what);
    };
    scuffle.onFracas = onFracas;
    this.outing = new Outing({
      ...{ scene, rig, me, sight, indoors, onFracas },
      family: home.actors,
      onSun: this.quality.light,
    });
  }

  /** 打架、拿東西、丟東西：在家是家人，出門是路人 */
  get scuffle(): Scuffle {
    return this.outing.scuffle ?? this.indoors;
  }

  /** 有家人離開牌桌，牌局要等他 */
  get someoneUp(): boolean {
    return this.indoors.folk.some(({ temper }) => !temper.seated);
  }

  private actor(seat: Seat): Actor | undefined {
    return this.scuffle.person(seat)?.actor;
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
    this.tabletop.resize(width, height);
  }

  feel(seat: Seat, mood: Mood, seconds?: number): void {
    this.actor(seat)?.feel(mood, seconds);
  }

  /** 伸手把牌放到桌上 */
  play(seat: Seat): void {
    this.scuffle.person(seat)?.gesture('tableToss');
  }

  talk(seat: Seat, seconds: number): void {
    this.actor(seat)?.talk(seconds);
  }

  /** 點畫面；x 和 y 是 0 到 1 */
  tap(x: number, y: number): Tap | null {
    const seen = this.sight.board(x, y);
    if (seen) return seen === 'secret' ? { thing: 'peek' } : null;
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
    if (this.outing.out) return this.outing.touch(part);
    const touched = this.toys.touch(part, this.rig.head);
    if (touched?.thing === 'sofa') this.me.rest();
    return touched;
  }

  /** 你是不是在這個人背後 */
  behind(seat: Seat): boolean {
    const actor = this.actor(seat);
    return actor !== undefined && this.me.behind(actor);
  }

  /** 跟這個人說話時看著他；坐著打牌就不轉頭 */
  face(seat: Seat): void {
    const actor = this.actor(seat);
    if (!actor) return;
    this.scuffle.person(seat)?.attend(LISTEN);
    const { x, y, z } = actor.whereabouts;
    this.rig.face(x, y, z);
    this.rig.walker.turnTo({ x, z });
  }

  /** 走動時面前摸得到什麼 */
  inReach(): string | null {
    return this.sight.inReach(this.rig.walker);
  }

  /** 掀桌：桌遊散得到處都是，桌上的東西跟著遭殃 */
  flip(): void {
    this.arsenal.flip(this.me.heading);
    this.tabletop.scatter();
  }

  /** 畫一格；回傳過了幾秒 */
  render(milliseconds: number): number {
    this.clock.update(milliseconds);
    const dt = Math.min(MAX_DT, this.clock.getDelta());
    this.quality.measure(this.clock.getDelta());
    this.animate(this.clock.getElapsed(), dt);
    this.renderer.clear();
    this.outing.draw(this.renderer, this.rig.camera, this.quality.rich);
    if (!this.showHand) return dt;
    this.renderer.clearDepth();
    const { scene, camera } = this.tabletop.overlay;
    this.renderer.render(scene, camera);
    return dt;
  }

  /** 家人看著走動的你，坐著打牌時講話才看你；蹲在背後就沒發現 */
  watch(walking: boolean): void {
    for (const actor of this.scuffle.actors) {
      const sneaking = this.me.posture === 'crouch' && this.me.behind(actor);
      const { x, z } = actor.whereabouts;
      const near = Math.hypot(x - this.me.at.x, z - this.me.at.z) < NOTICE;
      const caring = walking ? near && !sneaking : actor.talking || actor.mood !== 'calm';
      actor.lookAt(caring ? this.rig.head : null);
    }
  }

  /** 有人離開位子或坐回來，桌上的東西跟著變 */
  private seatEveryone(): void {
    const { away } = this;
    const up = this.indoors.folk.filter(({ temper }) => !temper.seated);
    if (up.length === away.size && up.every(({ actor }) => away.has(actor.seat))) return;
    this.away = new Set(up.map(({ actor }) => actor.seat));
    this.tabletop.leave(this.away);
  }

  /** 家人進來坐好；等他們到齊才開始 */
  async gather(): Promise<void> {
    await Promise.all([this.indoors.gather(), this.gallery.hang(this.indoors.folk)]);
  }

  private animate(time: number, dt: number): void {
    this.rig.update(dt);
    this.me.update(dt);
    this.outing.update(time, dt);
    this.scuffle.update(dt, time);
    this.gallery.update(time, dt, this.rig.still);
    this.seatEveryone();
    this.tabletop.update(dt);
    this.confetti.update(dt);
    this.toys.update(time, dt);
    this.atmosphere.update(time);
  }
}
