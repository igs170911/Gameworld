import { footing } from './collide';
import type { Spot } from './terrain';
import { here } from './terrain';

/** 每秒掉得多快多少；比真的快一點，手感才俐落 */
const GRAVITY = 125;
/** 離地這麼一點點還算站著 */
const TOUCH = 0.3;
/** 踩上矮東西時多快抬上去 */
const STEP_UP = 16;

/** 走下斜坡，地面一直在變低，差這麼多還算踩著 */
const SLOPE = 3;
/** 掉進水裡，離漂著的高度這麼近就浮住；多快浮上來、沉下去 */
const BOB = 1.5;
const RISE = 3;

/** 腳離地多高：站在牆上、車頂上，走出邊緣就掉下去 */
export class Fall {
  /** 腳底離地板多高 */
  lift = 0;
  /** 離開地面幾秒了；站著是 0 */
  airtime = 0;
  /** 落地時通知，從多高掉下來 */
  onLand: (drop: number) => void = () => undefined;
  /** 已經浮住了，潛下去不算掉下去 */
  private afloat = false;
  private speed = 0;
  private from = 0;

  reset(lift = 0): void {
    this.lift = this.from = lift;
    this.speed = this.airtime = 0;
  }

  /** float 是漂在水上的高度；踩得到底就是 null */
  update(at: Spot, dt: number, float: number | null = null): void {
    this.afloat = float !== null && (this.afloat || this.lift < float + BOB);
    if (float !== null && this.afloat) {
      this.reset(this.lift + (float - this.lift) * (1 - Math.exp(-dt * RISE)));
      return;
    }
    const { floor } = here().room;
    const ground = footing(at, floor + this.lift) - floor;
    if (this.lift <= ground + (ground < 0 ? SLOPE : TOUCH) && this.speed === 0) {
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
