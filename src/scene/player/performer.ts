export type Gait = 'walk' | 'run' | 'sneak';
export type Posture = 'stand' | 'crouch' | 'rest';
/** 做一次就停的動作 */
export type Gesture = 'jump' | 'pick' | 'throw' | 'reach' | 'drink' | 'stretch' | 'dance' | 'wave';

/** 錄的時候每秒走多遠；播快一點或慢一點，腳才不會在地上滑 */
const RECORDED: Record<Gait, number> = { walk: 10.7, run: 27.2, sneak: 7.9 };
export const PACE: Record<Gait, number> = { walk: 9, run: 17, sneak: 5.5 };
/** 這些動作可以邊走邊做，其他的要站好 */
const ON_THE_MOVE: ReadonlySet<Gesture> = new Set(['jump']);
const STILL = 0.6;

export interface Cue {
  readonly clip: string;
  readonly rate: number;
  readonly once: boolean;
}

/** 決定角色現在該播哪個動作。沒有畫面，可以直接測試 */
export class Performer {
  posture: Posture = 'stand';
  private gesture: { readonly name: Gesture; left: number } | null = null;

  /** 做一個動作；seconds 是這個動作多長 */
  perform(name: Gesture, seconds: number): void {
    if (this.posture === 'crouch') this.posture = 'stand';
    this.gesture = { name, left: seconds };
  }

  /** 正在做要站好的動作，不能走 */
  get planted(): boolean {
    return this.gesture !== null && !ON_THE_MOVE.has(this.gesture.name);
  }

  get busy(): boolean {
    return this.gesture !== null;
  }

  update(dt: number): void {
    if (!this.gesture) return;
    this.gesture.left -= dt;
    if (this.gesture.left <= 0) this.gesture = null;
  }

  /** speed 是現在實際移動多快 */
  cue(speed: number, gait: Gait): Cue {
    if (this.gesture) return { clip: this.gesture.name, rate: 1, once: true };
    if (this.posture === 'rest') return { clip: 'sit', rate: 1, once: false };
    if (speed > STILL) return { clip: gait, rate: speed / RECORDED[gait], once: false };
    return { clip: this.posture === 'crouch' ? 'crouch' : 'idle', rate: 1, once: false };
  }
}
