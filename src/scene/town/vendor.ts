import type { Opponent } from '../folk';
import type { Figure } from '../people/figure';
import type { Gesture } from '../people/performer';
import type { Spot } from '../terrain';
import { aroundStall } from './stall';
import { Stroller } from './stroller';

/** 離自己的位子多近就算站好了、客人多近他會看著你 */
const POST = { near: 3, customer: 60 } as const;
/** 平常往前看多遠 */
const AHEAD = 40;
/** 顧攤子的小動作：翻香腸、東張西望、抓頭，隔幾秒一次 */
const CHORES: readonly Gesture[] = ['reach', 'reach', 'look', 'shift', 'scratch', 'text'];
const EVERY = { least: 3, more: 6 } as const;

/** 香腸攤老闆：一直站在攤子後面，被惹到才跑出來，氣消了走回去 */
export class Vendor extends Stroller {
  private wait: number = EVERY.least;

  protected override step(dt: number, foe: Opponent): void {
    const { x, z, heading } = this.actor.home;
    const settled = Math.hypot(x - this.at.x, z - this.at.z) < POST.near;
    if (this.phase !== 'seated' || !settled) {
      super.step(dt, foe);
      return;
    }
    this.patience = Math.max(0, this.patience - dt);
    const far = Math.hypot(foe.at.x - x, foe.at.z - z);
    const ahead: Spot = { x: x + Math.sin(heading) * AHEAD, z: z + Math.cos(heading) * AHEAD };
    this.face(far < POST.customer ? foe.at : ahead);
  }

  /** 攤子擋在中間，從旁邊繞出去、繞回來 */
  protected override walk(goal: Spot, dt: number, foe: Spot, pace: number): void {
    super.walk(aroundStall(this.at, goal), dt, foe, pace);
  }

  protected override fidget(dt: number, figure: Figure): void {
    if (this.actor.talking) {
      super.fidget(dt, figure);
      return;
    }
    this.wait -= dt;
    if (this.wait > 0 || figure.performer.busy) return;
    this.wait = EVERY.least + EVERY.more * Math.random();
    const pick = CHORES[Math.floor(Math.random() * CHORES.length)];
    if (pick) figure.perform(pick);
  }
}
