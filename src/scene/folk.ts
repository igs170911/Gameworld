import * as THREE from 'three';
import type { Nature, Outburst, Phase } from '../street/temper';
import { Temper } from '../street/temper';
import type { Actor, Spot3 } from './cast';
import type { Figure } from './people/figure';
import { Habits } from './people/habits';
import type { Outfit } from './people/outfit';
import { Legs } from './legs';
import type { Gesture } from './people/performer';
import { bearing, knockback } from './knock';
import type { Pose } from './poses';
import { FISTS, POSES } from './poses';
import type { Spot } from './terrain';
import { glide, keepClear, roomToFall } from './collide';
import { here } from './terrain';

/** 椅子後面多遠可以站 */
const BEHIND = 4.6;
/** 追人時離多近就停下來 */
const CLOSE = 7.6;
const KEEP_AWAY = 11;
const HOME = 0.7;
const TALL = 14;
/** 這些時候人是滑過去的 */
const SLIDING: ReadonlySet<Phase> = new Set(['down', 'cowering', 'staggering', 'dodging']);
/** 被推、跳開、被車撞，各飛多遠 */
const SHOVED = 8;
const HOP = 4.5;
const THROWN = 20;
/** 沒在看誰的時候，眼睛看著桌上的牌 */
const CARDS = { x: 0, y: 0.5, z: 0.5 };
const SPEED: Record<Nature, number> = { brave: 16, thrower: 9, timid: 18 };

export interface Opponent {
  readonly at: Spot;
  readonly over: boolean;
}

/** 一個家人：平常坐在牌桌邊，被惹到就站起來 */
export class Folk extends Legs {
  readonly temper: Temper;
  at: Spot;
  heading: number;
  /** 看不見的圓柱，用來點這個人，比點模型省力 */
  readonly target: THREE.Mesh;
  protected figure: Figure | null = null;
  protected phase: Phase = 'seated';
  private readonly seat: Spot;
  /** 氣消了走回哪裡 */
  protected spot: Spot;
  /** 倒下、跪下的時候會挪到這裡，才不會卡在椅子或牆裡 */
  private fallen: Spot;
  /** 被推、被撞，正往哪裡飛 */
  private landing: Spot | null = null;
  private flying = false;
  private swings = 0;
  private readonly habits: Habits;
  /** 沒在看誰的時候，眼睛看哪裡 */
  protected focus: Spot3 = CARDS;
  /** 還會再站著聽你說多久 */
  protected patience = 0;

  constructor(
    readonly actor: Actor,
    nature: Nature,
  ) {
    super();
    this.temper = new Temper(nature);
    this.habits = new Habits(actor.name, Math.random);
    const { x, z, heading } = actor.home;
    this.seat = { x, z };
    this.heading = heading;
    this.spot = keepClear({
      x: x - Math.sin(heading) * BEHIND,
      z: z - Math.cos(heading) * BEHIND,
    });
    this.at = this.fallen = this.seat;
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    this.target = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, TALL), hidden);
    this.target.name = actor.name;
    this.target.position.set(x, actor.home.y + 2 - TALL / 2, z);
  }

  /** 身體下載好了 */
  join(figure: Figure): void {
    this.figure = figure;
    figure.group.rotation.y = this.heading;
    figure.performer.posture = this.poseFor('seated').posture ?? 'stand';
  }

  get ready(): boolean {
    return this.figure !== null;
  }

  get hand(): THREE.Object3D | undefined {
    return this.figure?.hand;
  }

  /** 身上的衣服；人還沒到就沒有 */
  get outfit(): Outfit | null {
    return this.figure?.outfit ?? null;
  }

  /** 做一個動作；沒坐著、或正在忙就算了 */
  gesture(name: Gesture): void {
    const { figure, temper } = this;
    if (figure && temper.seated) figure.perform(name);
  }

  update(dt: number, time: number, foe: Opponent): Outburst | null {
    const { actor, temper, figure } = this;
    actor.update(time, dt);
    if (!figure) return null;
    const event = temper.update(dt, {
      distance: Math.hypot(foe.at.x - this.at.x, foe.at.z - this.at.z),
      over: foe.over,
      home: Math.hypot(this.spot.x - this.at.x, this.spot.z - this.at.z) < HOME,
    });
    if (temper.phase !== this.phase) this.change(temper.phase, figure);
    this.travel(dt, foe);
    if (temper.seated) this.fidget(dt, figure);
    this.live(dt, figure);
    return event;
  }

  /** 坐著也不會乾坐：抓頭、撥頭髮、笑到拍手 */
  protected fidget(dt: number, figure: Figure): void {
    const { mood, talking } = this.actor;
    const fidget = this.habits.update(dt, { mood, talking, busy: figure.performer.busy });
    if (fidget) figure.perform(fidget);
  }

  /** 身體、臉、頭的位置，每一格更新一次 */
  private live(dt: number, figure: Figure): void {
    const { actor, target } = this;
    figure.update(this, dt);
    actor.facing = figure.group.rotation.y;
    figure.face.show(actor.shapes);
    figure.face.look(actor.gaze, actor.watching ?? this.focus);
    const { x, y, z } = figure.face.place;
    actor.whereabouts = { x, y, z };
    target.position.set(this.at.x, y + 2 - TALL / 2, this.at.z);
  }

  protected change(phase: Phase, figure: Figure): void {
    if (SLIDING.has(phase)) this.fallen = this.landing ?? this.sprawl(phase);
    if (phase === 'seated') this.settle();
    const { posture = 'stand', gesture } = this.poseFor(phase);
    this.phase = phase;
    figure.performer.posture = posture;
    // 被搶的時候兩手舉高
    figure.lifting = phase === 'cowering';
    if (gesture) figure.perform(gesture);
    if (phase !== 'choked') this.landing = null;
    this.flying = false;
  }

  /** 倒在哪裡：坐著被打倒，是從椅子上翻到後面；頭要有地方放 */
  private sprawl(phase: Phase): Spot {
    const from = this.at === this.seat ? this.spot : this.at;
    return phase === 'down' ? roomToFall(from, this.heading) : from;
  }

  /** 站著的人才能從背後制伏；坐在牌桌邊的不行 */
  get upright(): boolean {
    return !this.temper.seated;
  }

  /** 被推一把：往後踉蹌。回傳有沒有撞到牆、撞到桌子 */
  shove(from: Spot): boolean {
    const { goal, slammed } = knockback(this.at, bearing(from, this.at), SHOVED);
    this.temper.shove();
    this.landing = this.fallen = goal;
    this.face(from);
    return slammed;
  }

  /** 往旁邊跳開，躲過一拳 */
  evade(from: Spot): void {
    this.landing = knockback(this.at, bearing(from, this.at), HOP).goal;
  }

  /** 被車撞：往車頭的方向飛出去 */
  launch(heading: number): void {
    this.landing = knockback(this.at, heading, THROWN).goal;
    this.heading = heading + Math.PI;
    this.flying = true;
  }

  /** 被人從背後勒住 */
  choke(): void {
    this.landing = this.at;
    this.temper.choke();
  }

  /** 坐好了，對準椅子 */
  protected settle(): void {
    this.at = this.seat;
  }

  /** 有人找他說話，先不要走開 */
  attend(seconds: number): void {
    this.patience = seconds;
  }

  protected poseFor(phase: Phase): Pose {
    if (phase === 'down' && this.flying) return { posture: 'lying', gesture: 'flung' };
    if (phase === 'down' && this.phase === 'choked') return { posture: 'lying' };
    if (phase !== 'striking') return POSES[phase] ?? {};
    this.swings++;
    if (this.temper.nature === 'timid') return { gesture: 'kick' };
    return { gesture: FISTS[this.swings % FISTS.length] ?? 'punch' };
  }

  private travel(dt: number, foe: Opponent): void {
    const { x, z } = this.at;
    this.step(dt, foe);
    // 坐下、站起來是滑過去的，不要播走路
    const sliding = this.phase === 'rising' || this.phase === 'sitting';
    this.speed = sliding || dt === 0 ? 0 : Math.hypot(this.at.x - x, this.at.z - z) / dt;
    this.gait = this.speed > 14.5 ? 'run' : 'walk';
  }

  protected step(dt: number, foe: Opponent): void {
    const { phase } = this;
    if (phase === 'rising') this.at = glide(this.at, this.spot, dt);
    else if (SLIDING.has(phase)) this.at = glide(this.at, this.fallen, dt);
    else if (phase === 'sitting') {
      this.heading = this.actor.home.heading;
      this.at = glide(this.at, this.seat, dt);
    } else if (phase === 'chasing') this.chase(foe.at, dt);
    else if (phase === 'leaving') this.walk(this.spot, dt, foe.at, SPEED.thrower);
    else if (phase === 'fleeing') this.flee(foe.at, dt);
    else if (phase !== 'waking' && phase !== 'seated' && phase !== 'choked') this.face(foe.at);
  }

  private chase(goal: Spot, dt: number): void {
    const keep = this.temper.nature === 'thrower' ? KEEP_AWAY : CLOSE;
    if (Math.hypot(goal.x - this.at.x, goal.z - this.at.z) > keep)
      this.walk(goal, dt, goal, SPEED[this.temper.nature]);
    else this.face(goal);
  }

  /** 往離對方最遠的角落跑 */
  protected flee(from: Spot, dt: number): void {
    const far = (spot: Spot): number => Math.hypot(spot.x - from.x, spot.z - from.z);
    const [corner] = [...here().corners].sort((a, b) => far(b) - far(a));
    if (corner) this.walk(corner, dt, from, SPEED[this.temper.nature]);
  }
}
