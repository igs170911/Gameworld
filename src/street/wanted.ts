/** 做了什麼壞事，加幾顆星 */
export type Crime = 'steal' | 'rob' | 'hit' | 'floor' | 'throw' | 'smash' | 'bang' | 'flip';
const WEIGHT: Record<Crime, number> = {
  steal: 1,
  rob: 1.5,
  hit: 0.7,
  floor: 1,
  throw: 0.4,
  smash: 0.8,
  bang: 1.5,
  flip: 3,
};
export const MOST_STARS = 5;
/** 安分多久開始消、之後多久少一顆 */
const QUIET = 12;
const FADE = 5;

/** 全家現在多生氣，像通緝星星。安分一陣子就會慢慢消 */
export class Wanted {
  private heat = 0;
  private quiet = 0;

  get stars(): number {
    return Math.min(MOST_STARS, Math.floor(this.heat + 0.01));
  }

  commit(crime: Crime): void {
    this.heat = Math.min(MOST_STARS, this.heat + WEIGHT[crime]);
    this.quiet = 0;
  }

  clear(): void {
    this.heat = 0;
  }

  update(dt: number): void {
    this.quiet += dt;
    if (this.quiet > QUIET) this.heat = Math.max(0, this.heat - dt / FADE);
  }
}
