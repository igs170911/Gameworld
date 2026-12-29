/** 一口氣能衝幾秒、喘過來要幾秒、喘到剩多少才能再衝 */
const LUNGS = { full: 9, rest: 6, again: 0.3 } as const;

/** 衝刺的力氣：用完要喘一下 */
export class Breath {
  /** 還剩多少力氣，0 到 1 */
  left = 1;
  private wanting = false;
  private spent = false;

  /** 正在衝 */
  get sprinting(): boolean {
    return this.wanting && !this.spent;
  }

  set sprinting(wanting: boolean) {
    this.wanting = wanting;
  }

  /** going 是這一格真的在跑 */
  update(going: boolean, dt: number): void {
    const change = this.sprinting && going ? -dt / LUNGS.full : dt / LUNGS.rest;
    this.left = Math.min(1, Math.max(0, this.left + change));
    if (this.left === 0) this.spent = true;
    else if (this.left > LUNGS.again) this.spent = false;
  }
}
