import { footing } from './collide';
import type { Spot } from './terrain';
import { here } from './terrain';

/** 每秒掉得多快多少；比真的快一點，手感才俐落 */
const GRAVITY = 125;
/** 離地這麼一點點還算站著 */
const TOUCH = 0.3;
/** 踩上矮東西時多快抬上去 */
const STEP_UP = 16;

/** 腳離地多高：站在牆上、車頂上，走出邊緣就掉下去 */
export class Fall {
  /** 腳底離地板多高 */
  lift = 0;
  /** 離開地面幾秒了；站著是 0 */
  airtime = 0;
  /** 落地時通知，從多高掉下來 */
  onLand: (drop: number) => void = () => undefined;
  private speed = 0;
  private from = 0;

  reset(lift = 0): void {
    this.lift = this.from = lift;
    this.speed = this.airtime = 0;
  }

  update(at: Spot, dt: number): void {
    const { floor } = here().room;
    const ground = footing(at, floor + this.lift) - floor;
    if (this.lift <= ground + TOUCH && this.speed === 0) {
      this.lift += (ground - this.lift) * (1 - Math.exp(-dt * STEP_UP));
      this.from = this.lift;
      return;
    }
    this.airtime += dt;
    this.speed += GRAVITY * dt;
    this.lift = Math.max(ground, this.lift - this.speed * dt);
    if (this.lift > ground) return;
    const drop = this.from - ground;
    this.reset(ground);
    this.onLand(drop);
  }
}
