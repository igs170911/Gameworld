import * as THREE from 'three';
import type { Nature, Outburst, Phase } from '../street/temper';
import { Temper } from '../street/temper';
import type { Actor, Spot3 } from './cast';
import type { Figure } from './people/figure';
import { Habits } from './people/habits';
import type { Outfit } from './people/outfit';
import type { Gait, Gesture, Posture } from './people/performer';
import { headingFor } from './route';
import type { Spot } from './terrain';
import { glide, keepClear, roomToFall } from './collide';
import { here } from './terrain';

/** 椅子後面多遠可以站 */
const BEHIND = 4.6;
/** 追人時離多近就停下來 */
const CLOSE = 2.9;
const KEEP_AWAY = 9;
const HOME = 0.7;
const BODY = 2.7;
const TALL = 14;
/** 沒在看誰的時候，眼睛看著桌上的牌 */
const CARDS = { x: 0, y: 0.5, z: 0.5 };
const SPEED: Record<Nature, number> = { brave: 12.5, thrower: 7, timid: 14 };

export interface Pose {
  readonly posture?: Posture;
  readonly gesture?: Gesture;
}
const POSES: Partial<Record<Phase, Pose>> = {
  rising: { gesture: 'standUp' },
  chasing: { posture: 'guard' },
  throwing: { gesture: 'throw' },
  fleeing: { posture: 'stand' },
  reeling: { gesture: 'flinch' },
  down: { posture: 'down' },
  waking: { gesture: 'getUp' },
  leaving: { posture: 'stand' },
  sitting: { posture: 'table', gesture: 'sitDown' },
  seated: { posture: 'table' },
};
const FISTS: readonly Gesture[] = ['punch', 'hook'];

export interface Opponent {
  readonly at: Spot;
  readonly over: boolean;
}

/** 不要跟對方疊在一起 */
function apartFrom(foe: Spot, spot: Spot): Spot {
  const [dx, dz] = [spot.x - foe.x, spot.z - foe.z];
  const gap = Math.hypot(dx, dz);
  if (gap >= BODY || gap === 0) return spot;
  return { x: foe.x + (dx / gap) * BODY, z: foe.z + (dz / gap) * BODY };
}

/** 一個家人：平常坐在牌桌邊，被惹到就站起來 */
export class Folk {
  readonly temper: Temper;
  at: Spot;
  heading: number;
  speed = 0;
  gait: Gait = 'walk';
  /** 看不見的圓柱，用來點這個人，比點模型省力 */
  readonly target: THREE.Mesh;
  protected figure: Figure | null = null;
  protected phase: Phase = 'seated';
  private readonly seat: Spot;
  /** 氣消了走回哪裡 */
  protected spot: Spot;
  /** 倒下、跪下的時候會挪到這裡，才不會卡在椅子或牆裡 */
  private fallen: Spot;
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
    this.temper = new Temper(nature);
    this.habits = new Habits(actor.name, Math.random);
    const { x, z, heading } = actor.home;
    this.heading = heading;
    this.seat = { x, z };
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
    const { at, seat, spot } = this;
    // 坐著被打倒，是從椅子上翻到後面
    if (phase === 'down') this.fallen = roomToFall(at === seat ? spot : at, this.heading);
    if (phase === 'cowering') this.fallen = at === seat ? spot : at;
    if (phase === 'seated') this.settle();
    this.phase = phase;
    const { posture = 'stand', gesture } = this.poseFor(phase);
    figure.performer.posture = posture;
    // 被搶的時候兩手舉高
    figure.lifting = phase === 'cowering';
    if (gesture) figure.perform(gesture);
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
    this.gait = this.speed > 10 ? 'run' : 'walk';
  }

  protected step(dt: number, foe: Opponent): void {
    const { phase } = this;
    if (phase === 'rising') this.at = glide(this.at, this.spot, dt);
    else if (phase === 'down' || phase === 'cowering') this.at = glide(this.at, this.fallen, dt);
    else if (phase === 'sitting') {
      this.heading = this.actor.home.heading;
      this.at = glide(this.at, this.seat, dt);
    } else if (phase === 'chasing') this.chase(foe.at, dt);
    else if (phase === 'leaving') this.walk(this.spot, dt, foe.at, SPEED.thrower);
    else if (phase === 'fleeing') this.flee(foe.at, dt);
    else if (phase !== 'waking' && phase !== 'seated') this.face(foe.at);
  }

  private chase(goal: Spot, dt: number): void {
    const keep = this.temper.nature === 'thrower' ? KEEP_AWAY : CLOSE;
    if (Math.hypot(goal.x - this.at.x, goal.z - this.at.z) > keep) this.walk(goal, dt, goal);
    else this.face(goal);
  }

  /** 往離對方最遠的角落跑 */
  protected flee(from: Spot, dt: number): void {
    const far = (spot: Spot): number => Math.hypot(spot.x - from.x, spot.z - from.z);
    const [corner] = [...here().corners].sort((a, b) => far(b) - far(a));
    if (corner) this.walk(corner, dt, from);
  }

  protected walk(goal: Spot, dt: number, foe: Spot, pace = SPEED[this.temper.nature]): void {
    const left = Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
    if (left < 0.1) return;
    const [ux, uz] = headingFor(this.at, goal);
    const step = Math.min(left, pace * dt);
    this.heading = Math.atan2(ux, uz);
    const next = { x: this.at.x + ux * step, z: this.at.z + uz * step };
    this.at = keepClear(apartFrom(foe, next));
  }

  protected face({ x, z }: Spot): void {
    this.heading = Math.atan2(x - this.at.x, z - this.at.z);
  }
}
