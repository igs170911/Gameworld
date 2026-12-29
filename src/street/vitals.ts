const FULL_HEARTS = 5;
/** 多久沒被打就開始回血、多久回一顆 */
const CALM = 6;
const HEAL = 2.5;
/** 剛挨一下，短時間內不會再扣 */
const MERCY = 0.6;

/** 你的血量 */
export class Vitals {
  private left = FULL_HEARTS;
  private since = CALM;

  get hearts(): number {
    return Math.ceil(this.left);
  }

  /** 回傳是不是倒下了 */
  hurt(power = 1): boolean {
    if (this.since < MERCY || this.left <= 0) return false;
    this.since = 0;
    this.left = Math.max(0, Math.ceil(this.left) - power);
    return this.left === 0;
  }

  heal(): void {
    this.left = FULL_HEARTS;
    this.since = CALM;
  }

  update(dt: number): void {
    this.since += dt;
    if (this.left > 0 && this.since > CALM)
      this.left = Math.min(FULL_HEARTS, this.left + dt / HEAL);
  }
}
