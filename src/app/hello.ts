import type { Stage } from '../scene/stage';
import type { Family } from './family';
import { greet, isStranger } from './strangers';

/** 走到多近會跟你打招呼；同一個人隔多久才再打一次（秒） */
const NEAR = 24;
const AGAIN = 45;

/** 路人看到你走近，先開口打招呼 */
export class Hello {
  private readonly rest = new Map<number, number>();

  constructor(
    private readonly stage: Stage,
    private readonly family: Family,
  ) {}

  update(dt: number): void {
    const { scuffle, me } = this.stage;
    if (me.riding) return;
    for (const { actor, temper, at } of scuffle.folk) {
      const wait = (this.rest.get(actor.seat) ?? 0) - dt;
      this.rest.set(actor.seat, wait);
      const near = Math.hypot(at.x - me.at.x, at.z - me.at.z) < NEAR;
      if (wait > 0 || !near || !temper.seated || !isStranger(actor.seat)) continue;
      this.rest.set(actor.seat, AGAIN);
      this.family.chat([greet(actor.seat, Math.random)]);
    }
  }
}
