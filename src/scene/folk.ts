import * as THREE from 'three';
import type { Nature, Outburst, Phase } from '../street/temper';
import { Temper } from '../street/temper';
import type { Actor } from './cast';
import type { Figure } from './player/figure';
import type { Gait, Gesture, Posture } from './player/performer';
import { headingFor } from './route';
import type { Spot } from './walker';
import { glide, keepClear, roomToFall } from './walker';

/** 椅子後面多遠可以站 */
const BEHIND = 4.6;
/** 追人時離多近就停下來 */
const CLOSE = 2.9;
const KEEP_AWAY = 9;
const HOME = 0.7;
const BODY = 2.7;
const TALL = 7.6;
const SPEED: Record<Nature, number> = { brave: 12.5, thrower: 7, timid: 14 };

interface Pose {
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
  sitting: { gesture: 'sitDown' },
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

/** 一個家人的身體：平常是坐著的模型，被惹到就換成站得起來的那個 */
export class Folk {
  readonly temper: Temper;
  at: Spot;
  heading: number;
  speed = 0;
  gait: Gait = 'walk';
  /** 看不見的圓柱，站起來的時候才點得到 */
  readonly target: THREE.Mesh;
  private figure: Figure | null = null;
  private phase: Phase = 'seated';
  private readonly seat: Spot;
  private readonly spot: Spot;
  /** 倒下、跪下的時候會挪到這裡，才不會卡在椅子或牆裡 */
  private fallen: Spot;
  private swings = 0;

  constructor(
    readonly actor: Actor,
    nature: Nature,
  ) {
    this.temper = new Temper(nature);
    const { neck, facing } = actor;
    this.heading = facing;
    this.seat = { x: neck.x, z: neck.z };
    this.spot = keepClear({
      x: neck.x - Math.sin(facing) * BEHIND,
      z: neck.z - Math.cos(facing) * BEHIND,
    });
    this.at = this.fallen = this.seat;
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    this.target = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 14), hidden);
    this.target.name = actor.name;
    this.target.visible = false;
  }

  /** 站起來的身體下載好了 */
  join(figure: Figure): void {
    this.figure = figure;
  }

  get ready(): boolean {
    return this.figure !== null;
  }

  get hand(): THREE.Object3D | undefined {
    return this.figure?.hand;
  }

  update(dt: number, foe: Opponent): Outburst | null {
    const { temper, figure } = this;
    if (!figure) return null;
    const event = temper.update(dt, {
      distance: Math.hypot(foe.at.x - this.at.x, foe.at.z - this.at.z),
      over: foe.over,
      home: Math.hypot(this.spot.x - this.at.x, this.spot.z - this.at.z) < HOME,
    });
    if (temper.phase !== this.phase) this.change(temper.phase, figure);
    this.travel(dt, foe);
    if (temper.seated) return event;
    figure.update(this, dt);
    this.target.position.set(this.at.x, 0, this.at.z);
    this.actor.whereabouts = { x: this.at.x, y: this.headHeight(), z: this.at.z };
    return event;
  }

  /** 換成站著的或坐著的身體 */
  private show(standing: boolean): void {
    for (const mesh of this.actor.bodies) mesh.visible = !standing;
    this.target.visible = standing;
    if (this.figure) this.figure.group.visible = standing;
    if (!standing) this.actor.whereabouts = this.actor.neck;
  }

  private change(phase: Phase, figure: Figure): void {
    const { at, seat, spot } = this;
    // 坐著被打倒，是從椅子上翻到後面
    if (phase === 'down') this.fallen = roomToFall(at === seat ? spot : at, this.heading);
    if (phase === 'cowering') this.fallen = at === seat ? spot : at;
    if (this.phase === 'seated') {
      this.at = this.seat;
      this.heading = this.actor.facing;
      figure.group.rotation.y = this.heading;
      this.show(true);
    }
    this.phase = phase;
    if (phase === 'seated') {
      this.show(false);
      return;
    }
    const { posture = 'stand', gesture } = this.poseFor(phase);
    figure.performer.posture = posture;
    // 被搶的時候兩手舉高
    figure.lifting = phase === 'cowering';
    if (gesture) figure.perform(gesture);
  }

  private poseFor(phase: Phase): Pose {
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

  private step(dt: number, foe: Opponent): void {
    const { phase } = this;
    if (phase === 'rising') this.at = glide(this.at, this.spot, dt);
    else if (phase === 'down' || phase === 'cowering') this.at = glide(this.at, this.fallen, dt);
    else if (phase === 'sitting') {
      this.heading = this.actor.facing;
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
  private flee(from: Spot, dt: number): void {
    const corners = [
      { x: -10, z: 13 },
      { x: 10, z: 13 },
      { x: 3, z: -14.5 },
      { x: 9.8, z: -8.4 },
    ];
    const far = (spot: Spot): number => Math.hypot(spot.x - from.x, spot.z - from.z);
    const [corner] = corners.sort((a, b) => far(b) - far(a));
    if (corner) this.walk(corner, dt, from);
  }

  private walk(goal: Spot, dt: number, foe: Spot, pace = SPEED[this.temper.nature]): void {
    const left = Math.hypot(goal.x - this.at.x, goal.z - this.at.z);
    if (left < 0.1) return;
    const [ux, uz] = headingFor(this.at, goal);
    const step = Math.min(left, pace * dt);
    this.heading = Math.atan2(ux, uz);
    const next = { x: this.at.x + ux * step, z: this.at.z + uz * step };
    this.at = keepClear(apartFrom(foe, next));
  }

  private face({ x, z }: Spot): void {
    this.heading = Math.atan2(x - this.at.x, z - this.at.z);
  }

  private headHeight(): number {
    if (this.phase === 'down') return -5.5;
    return TALL;
  }
}
