export type Gait = 'walk' | 'run' | 'sneak';
export type Posture = 'stand' | 'crouch' | 'rest' | 'guard' | 'cower' | 'down' | 'table';
/** 坐在牌桌邊的小動作 */
export type Fidget =
  | 'tableEase'
  | 'tableLook'
  | 'tableScratch'
  | 'tableFace'
  | 'tableHair'
  | 'tableThink'
  | 'tableYawn'
  | 'tableNervous'
  | 'tableShrug'
  | 'tableLaugh'
  | 'tableCheer'
  | 'tableClap'
  | 'tableAngry'
  | 'tableTalk'
  | 'tableToss';
/** 做一次就停的動作 */
export type Gesture =
  | Fidget
  | 'jump'
  | 'pick'
  | 'throw'
  | 'reach'
  | 'drink'
  | 'stretch'
  | 'dance'
  | 'wave'
  | 'laugh'
  | 'cheer'
  | 'punch'
  | 'hook'
  | 'kick'
  | 'roll'
  | 'flinch'
  | 'getUp'
  | 'standUp'
  | 'sitDown';

/** 錄的時候每秒走多遠；播快一點或慢一點，腳才不會在地上滑 */
const RECORDED: Record<Gait, number> = { walk: 13.7, run: 28.7, sneak: 7.9 };
export const PACE: Record<Gait, number> = { walk: 10.5, run: 19, sneak: 5.5 };
/** 這些動作可以邊走邊做，其他的要站好 */
const ON_THE_MOVE: ReadonlySet<Gesture> = new Set(['jump', 'roll']);
/** 站著不走的時候播什麼；倒地只播一次，停在最後一格 */
const HOLDS: Record<Posture, string> = {
  stand: 'idle',
  crouch: 'crouch',
  rest: 'sit',
  guard: 'guard',
  cower: 'cower',
  down: 'fall',
  table: 'table',
};
/** 這些姿勢不會動 */
const FIXED: ReadonlySet<Posture> = new Set(['rest', 'cower', 'down', 'table']);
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
    return this.down || (this.gesture !== null && !ON_THE_MOVE.has(this.gesture.name));
  }

  get down(): boolean {
    return this.posture === 'down';
  }

  /** 正在做哪個動作 */
  get doing(): Gesture | null {
    return this.gesture?.name ?? null;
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
    const { posture } = this;
    if (speed > STILL && !FIXED.has(posture))
      return { clip: gait, rate: speed / RECORDED[gait], once: false };
    return { clip: HOLDS[posture], rate: 1, once: posture === 'down' };
  }
}
