import type { Nature, Phase } from '../../street/temper';
import type { Actor } from '../cast';
import type { Opponent } from '../folk';
import type { Pose } from '../poses';
import { Folk } from '../folk';
import type { Figure } from '../people/figure';
import type { Gesture } from '../people/performer';
import type { Spot } from '../terrain';
import { isBehind } from '../nearby';

/** 平常走多快、離下一點多近就算到了 */
const PACE = 11;
const CLOSE = 3;
/** 你走到多近，他會停下來看你；看多久、隔多久才再停 */
const GREETING = { near: 26, wait: 4, again: 25 } as const;
/** 走到路的兩頭，休息幾秒再走回來 */
const BREAK = { least: 3, more: 6 } as const;
/** 停下來時會做的小動作 */
const PAUSES: readonly Gesture[] = ['text', 'look', 'phone', 'stretch', 'scratch', 'soda', 'shift'];
/** 逃跑的時候一次跑幾個點 */
const LEAP = 4;
/** 逃跑多快 */
const FLEEING = 18;
/** 太遠就不畫 */
const FAR = 1700;
/** 走路時眼睛看前面多遠 */
const AHEAD = 60;

/** 路人：沿著路邊來回走，被惹到就跟家人一樣會反應 */
export class Stroller extends Folk {
  /** 你走遠了，就換去你附近的路上散步 */
  wander: (near: Spot) => readonly Spot[] | null = () => null;
  /** 正要走去第幾個點、往前還是往回 */
  private next: number;
  private way: 1 | -1 = 1;
  private greeted = 0;
  private breath = 0;

  constructor(
    actor: Actor,
    nature: Nature,
    private route: readonly Spot[],
    private readonly random: () => number,
  ) {
    super(actor, nature);
    this.next = this.nearest();
  }

  override update(dt: number, time: number, foe: Opponent): ReturnType<Folk['update']> {
    const event = super.update(dt, time, foe);
    if (this.phase === 'seated' && this.gapTo(foe.at) > FAR) this.follow(foe.at);
    if (this.figure) this.figure.group.visible = this.gapTo(foe.at) < FAR;
    const { x, z } = this.at;
    const [ux, uz] = [Math.sin(this.heading), Math.cos(this.heading)];
    this.focus = { x: x + ux * AHEAD, y: this.actor.whereabouts.y, z: z + uz * AHEAD };
    return event;
  }

  override get upright(): boolean {
    return true;
  }

  /** 站著，不是坐著 */
  protected override poseFor(phase: Phase): Pose {
    if (phase === 'seated' || phase === 'sitting') return { posture: 'stand' };
    return phase === 'rising' ? { gesture: 'flinch' } : super.poseFor(phase);
  }

  protected override settle(): void {
    this.next = this.nearest();
  }

  protected override change(phase: Phase, figure: Figure): void {
    // 本來就站著，不用像坐著的人滑到椅子旁邊
    if (phase === 'rising') this.spot = this.at;
    super.change(phase, figure);
    if (phase === 'leaving') this.spot = this.route[this.nearest()] ?? this.at;
  }

  /** 說話時比手畫腳；停下來休息才做別的動作 */
  protected override fidget(dt: number, figure: Figure): void {
    if (this.actor.talking && !figure.performer.busy) {
      figure.perform(this.random() < 0.6 ? 'talk' : 'shrug');
      return;
    }
    if (this.breath <= 0 || this.breath - dt > 1.5 || figure.performer.busy) return;
    const pick = PAUSES[Math.floor(this.random() * PAUSES.length)];
    if (pick && this.random() < dt) figure.perform(pick);
  }

  protected override step(dt: number, foe: Opponent): void {
    this.patience = Math.max(0, this.patience - dt);
    if (this.phase === 'seated') this.stroll(dt, foe.at);
    else if (this.phase !== 'sitting') super.step(dt, foe);
  }

  /** 沿著路跑，離對方越遠越好 */
  protected override flee(from: Spot, dt: number): void {
    const here = this.nearest();
    const away = (i: number): number => {
      const spot = this.route[i];
      return spot ? Math.hypot(spot.x - from.x, spot.z - from.z) : -1;
    };
    const goal = away(here + LEAP) > away(here - LEAP) ? here + LEAP : here - LEAP;
    const last = this.route.length - 1;
    const spot = this.route[Math.min(last, Math.max(0, goal))];
    if (spot) this.walk(spot, dt, from, FLEEING);
  }

  private stroll(dt: number, foe: Spot): void {
    this.greeted -= dt;
    this.breath -= dt;
    if (this.actor.talking || this.patience > 0) {
      this.face(foe);
      return;
    }
    const seen = this.gapTo(foe) < GREETING.near && !isBehind(this.actor, foe);
    if (this.greeted <= 0 && seen) {
      this.greeted = GREETING.again;
      this.attend(GREETING.wait);
      this.gesture('wave');
      return;
    }
    if (this.breath > 0) return;
    const goal = this.route[this.next];
    if (!goal) return;
    this.walk(goal, dt, foe, PACE);
    if (this.gapTo(goal) < CLOSE) this.advance();
  }

  /** 太遠了看不到，換一條路，從那裡走過來 */
  private follow(foe: Spot): void {
    const route = this.wander(foe);
    const [first] = route ?? [];
    if (!route || !first) return;
    this.route = route;
    this.at = first;
    [this.next, this.way, this.breath] = [1, 1, 0];
  }

  private advance(): void {
    if (this.route[this.next + this.way] === undefined) {
      this.way = this.way === 1 ? -1 : 1;
      this.breath = BREAK.least + BREAK.more * this.random();
    }
    this.next += this.way;
  }

  private gapTo({ x, z }: Spot): number {
    return Math.hypot(x - this.at.x, z - this.at.z);
  }

  /** 路線上離現在最近的點 */
  private nearest(): number {
    const gaps = this.route.map((spot) => this.gapTo(spot));
    return gaps.indexOf(Math.min(...gaps));
  }
}
