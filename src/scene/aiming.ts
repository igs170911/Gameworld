import * as THREE from 'three';
import type { Flight, Look } from './ballistics';
import { throwTo, trace, within } from './ballistics';
import type { CameraRig } from './cameraRig';
import type { Folk } from './folk';
import { Hiding } from './hiding';
import { Impacts } from './impact';
import type { Stance } from './people/gestures';
import { bearing, between } from './knock';
import type { Presence } from './presence';
import { GRAVITY } from './props/tumble';
import type { Scuffle } from './scuffle';
import { Shots } from './shots';
import type { Sight } from './sight';

export type Toy = Exclude<Stance, 'toss'>;
/** 手丟多快；越重丟得越慢 */
const TOSS = { pace: 88, heavy: 14, least: 46 } as const;
/** 準心偏這麼多（弧度）以內，會自己貼到人身上 */
const MAGNET = 0.075;
/** 剛舉起來的時候，自動轉過去對準：多遠、多偏以內的人，花幾秒 */
const LOCK = { far: 110, wide: 0.6, seconds: 0.9 } as const;
/** 什麼都沒看到的時候，當作在瞄多遠的地方 */
const FAR = 400;
/** 胸口比臉低多少 */
const CHEST = 2.2;
/** 隔幾格重算一次拋物線 */
const PREVIEW = 3;
const INK = { rainy: 1, fine: 0 } as const;

interface World {
  readonly me: Presence;
  readonly rig: CameraRig;
  readonly sight: Sight;
  /** 現在這張地圖上的人和東西 */
  readonly ring: () => Scuffle;
}

/** 舉起來瞄準：彈弓、水槍，或手上拿的東西 */
export class Aiming {
  readonly shots: Shots;
  /** 躲在牆邊、車後面 */
  readonly hiding: Hiding;
  on = false;
  toy: Toy = 'sling';
  /** 準心在人身上 */
  marked = false;
  private readonly impacts: Impacts;
  private readonly look: Look;
  private target = new THREE.Vector3();
  private firing = false;
  /** 這次瞄準是要丟東西 */
  private tossing = false;
  private frame = 0;
  /** 正在轉過去對準誰、剩幾秒 */
  private lock: { readonly folk: Folk; left: number } | null = null;

  constructor(private readonly world: World) {
    const { me, ring, sight } = world;
    this.look = (from, to) => sight.between(from, to);
    this.shots = new Shots(this.look);
    this.hiding = new Hiding(me);
    this.impacts = new Impacts(ring);
    this.shots.onHit = (impact) => {
      this.impacts.land(impact);
    };
  }

  /** 手上有東西就是準備丟，不然就拿玩具 */
  get stance(): Stance {
    return this.world.ring().hands.held === null ? this.toy : 'toss';
  }

  start(toy?: Toy): void {
    const { me, rig } = this.world;
    if (toy) this.toy = toy;
    if (this.on || me.riding || me.swim.on || me.down) return;
    if (!this.hiding.on) me.pose(me.posture === 'crouch' ? 'crouch' : 'stand');
    this.on = true;
    rig.aim(1);
    me.breath.sprinting = false;
    const folk = this.nearest();
    this.lock = folk && { folk, left: LOCK.seconds };
  }

  stop(): void {
    const { me, rig } = this.world;
    this.on = this.firing = this.marked = this.tossing = false;
    rig.aim(null);
    me.sidle.facing = null;
    me.aiming = null;
    this.shots.arc.show(null, null);
  }

  /** 坐下來、換地圖：全部收掉 */
  reset(): void {
    this.stop();
    this.hiding.leave();
    this.shots.clear();
  }

  swap(): void {
    this.toy = this.toy === 'sling' ? 'gun' : 'sling';
  }

  /** 按下、放開發射；回傳有沒有丟東西出去（要算壞事） */
  trigger(down: boolean): boolean {
    this.firing = down && this.on && this.stance === 'gun';
    if (!down || !this.on) return false;
    if (this.stance === 'toss') return this.toss();
    return this.stance === 'sling' && this.snap();
  }

  update(dt: number, dusk: boolean): void {
    const { me } = this.world;
    this.shots.dim(dusk ? INK.rainy : INK.fine);
    this.shots.update(dt);
    this.impacts.update(dt);
    this.hiding.update(dt, this.on);
    if (!this.on) return;
    if (me.riding || me.swim.on || me.down || this.spent) this.stop();
    else this.level(dt);
  }

  /** 東西丟出去了，手就放下來 */
  private get spent(): boolean {
    return this.tossing && this.stance !== 'toss' && this.world.me.doing !== 'throw';
  }

  /** 身體轉向準心，手舉好 */
  private level(dt: number): void {
    const { me, rig } = this.world;
    this.tossing ||= this.stance === 'toss';
    // 右手舉著東西會擋住畫面，換從左邊看
    rig.aim(this.tossing ? -1 : 1);
    this.zeroIn(dt);
    const { pitch, yaw } = rig.gaze;
    me.sidle.facing = yaw + Math.PI;
    me.aiming = { stance: this.tossing ? 'toss' : this.stance, pitch };
    this.target = this.find();
    if (this.firing) this.squirt(dt);
    this.preview();
  }

  /** 舉起來那一刻，畫面前方最近的人 */
  private nearest(): Folk | null {
    const { me, rig, ring } = this.world;
    const facing = rig.gaze.yaw + Math.PI;
    const near = ring().folk.filter(({ at, temper }) => {
      const far = Math.hypot(at.x - me.at.x, at.z - me.at.z);
      return temper.awake && far < LOCK.far && between(bearing(me.at, at), facing) < LOCK.wide;
    });
    const gap = ({ at }: Folk): number => Math.hypot(at.x - me.at.x, at.z - me.at.z);
    return near.sort((a, b) => gap(a) - gap(b))[0] ?? null;
  }

  /** 剛舉起來：畫面自己轉過去對準他；手一拖就放掉 */
  private zeroIn(dt: number): void {
    const { rig, sight, me } = this.world;
    if (!this.lock || rig.held || (this.lock.left -= dt) < 0) {
      this.lock = null;
      return;
    }
    const { origin, direction } = sight.centre(me.at);
    const way = chestOf(this.lock.folk).sub(origin).normalize();
    const turn = Math.atan2(direction.x, direction.z) - Math.atan2(way.x, way.z);
    rig.pan(-Math.atan2(Math.sin(turn), Math.cos(turn)), Math.asin(way.y) - Math.asin(direction.y));
  }

  /** 準心對著哪裡；旁邊有人就貼過去 */
  private find(): THREE.Vector3 {
    const { sight, me, ring } = this.world;
    const ray = sight.centre(me.at);
    const seen = this.look(ray.origin, ray.at(FAR, new THREE.Vector3()));
    const reach = seen ? seen.point.distanceTo(ray.origin) + 4 : FAR;
    const folk = ring().folk.filter(({ temper }) => temper.awake);
    const person = folk.find((one) => {
      const way = chestOf(one).sub(ray.origin);
      return way.length() < reach && way.angleTo(ray.direction) < MAGNET;
    });
    const hit = folk.some(({ actor }) => actor.name === seen?.part);
    this.marked = hit || person !== undefined;
    if (person && !hit) return chestOf(person);
    return seen?.point ?? ray.at(FAR, new THREE.Vector3());
  }

  /** 彈弓放手 */
  private snap(): boolean {
    const { me, ring } = this.world;
    const from = me.mouth;
    if (!from || !me.perform('fireSling')) return false;
    this.shots.stone(from, this.target.clone().sub(from).normalize());
    ring().onFracas({ kind: 'twang' });
    return false;
  }

  private squirt(dt: number): void {
    const { me, ring } = this.world;
    const from = me.mouth;
    if (!from) return;
    const { pace, gravity } = Shots.jet;
    const speed = throwTo(from, within(from, this.target, pace, gravity), pace, gravity);
    if (this.shots.spray(from, speed, dt)) ring().onFracas({ kind: 'squirt' });
  }

  private toss(): boolean {
    return this.world.ring().throw(undefined, () => this.flight(this.world.me.palm).speed);
  }

  /** 從手上丟出去會怎麼飛 */
  private flight(from: THREE.Vector3): Flight {
    const { mass } = this.world.ring().hands;
    const pace = Math.max(TOSS.least, TOSS.pace - TOSS.heavy * mass);
    const goal = within(from, this.target, pace, GRAVITY);
    return { from, speed: throwTo(from, goal, pace, GRAVITY), gravity: GRAVITY };
  }

  private preview(): void {
    const { arc } = this.shots;
    if (this.stance !== 'toss' || this.world.me.doing === 'throw') {
      arc.show(null, null);
      return;
    }
    if (this.frame++ % PREVIEW !== 0) return;
    const flight = this.flight(this.world.me.palm);
    arc.show(flight, trace(flight, this.look));
  }
}

function chestOf({ actor }: Folk): THREE.Vector3 {
  const { x, y, z } = actor.whereabouts;
  return new THREE.Vector3(x, y - CHEST, z);
}
