export type Gait = 'walk' | 'run' | 'sprint' | 'sneak';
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
  | 'leap'
  | 'vault'
  | 'hoist'
  | 'climb'
  | 'land'
  | 'yank'
  | 'pick'
  | 'throw'
  | 'reach'
  | 'drink'
  | 'stretch'
  | 'dance'
  | 'wave'
  | 'look'
  | 'shift'
  | 'scratch'
  | 'clap'
  | 'shrug'
  | 'talk'
  | 'scold'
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
const RECORDED: Record<Gait, number> = { walk: 13.7, run: 28.7, sprint: 58.4, sneak: 7.9 };
export const PACE: Record<Gait, number> = { walk: 12, run: 23, sprint: 42, sneak: 6.5 };
/** 這些動作整個身體邊走邊做 */
const ON_THE_MOVE: ReadonlySet<Gesture> = new Set([
  ...(['jump', 'leap', 'roll', 'vault', 'hoist', 'climb'] as const),
]);
/** 這些只用到上半身，走起來腳照走 */
const CARRIED: ReadonlySet<Gesture> = new Set([
  ...(['wave', 'laugh', 'cheer', 'clap', 'shrug', 'talk', 'scold', 'drink', 'scratch'] as const),
]);
/** 這些一走動就不做了 */
const IDLING: ReadonlySet<Gesture> = new Set(['dance', 'stretch', 'look', 'shift', 'land']);
/** 其他的要站好才能做 */
const isPlanted = (name: Gesture): boolean =>
  !ON_THE_MOVE.has(name) && !CARRIED.has(name) && !IDLING.has(name);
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
  /** 上半身另外做的動作 */
  readonly upper?: Gesture;
}

/** 決定角色現在該播哪個動作。沒有畫面，可以直接測試 */
export class Performer {
  posture: Posture = 'stand';
  /** 腳沒踩到東西，正在往下掉 */
  airborne = false;
  private gesture: { readonly name: Gesture; left: number } | null = null;

  /** 做一個動作；seconds 是這個動作多長 */
  perform(name: Gesture, seconds: number): void {
    if (this.posture === 'crouch') this.posture = 'stand';
    this.gesture = { name, left: seconds };
  }

  /** 正在做要站好的動作，不能走 */
  get planted(): boolean {
    return this.down || (this.gesture !== null && isPlanted(this.gesture.name));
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

  /** 正在往下掉；跳、翻牆的時候照原本的動作 */
  private get falling(): boolean {
    return this.airborne && !(this.doing && ON_THE_MOVE.has(this.doing));
  }

  update(dt: number): void {
    if (!this.gesture) return;
    this.gesture.left -= dt;
    if (this.gesture.left <= 0) this.gesture = null;
  }

  /** 一走動，發呆的小動作就算了 */
  private stopIdling(): void {
    if (this.gesture && IDLING.has(this.gesture.name)) this.gesture = null;
  }

  /** speed 是現在實際移動多快 */
  cue(speed: number, gait: Gait): Cue {
    const { posture } = this;
    if (this.falling) return { clip: 'air', rate: 1, once: false };
    const moving = speed > STILL && !FIXED.has(posture);
    if (moving) this.stopIdling();
    const doing = this.doing;
    if (doing && !(moving && CARRIED.has(doing))) return { clip: doing, rate: 1, once: true };
    if (moving) {
      const steps = { clip: gait, rate: speed / RECORDED[gait], once: false };
      return doing ? { ...steps, upper: doing } : steps;
    }
    return { clip: HOLDS[posture], rate: 1, once: posture === 'down' };
  }
}
