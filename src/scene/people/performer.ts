export type Gait = 'walk' | 'run' | 'sprint' | 'sneak';
export type Posture =
  | 'stand'
  | 'crouch'
  | 'rest'
  | 'ground'
  | 'lean'
  | 'guard'
  | 'cower'
  | 'down'
  | 'lying'
  | 'block'
  | 'table';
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
  | 'soda'
  | 'smoke'
  | 'phone'
  | 'text'
  | 'photo'
  | 'selfie'
  | 'salute'
  | 'thumb'
  | 'nod'
  | 'refuse'
  | 'groove'
  | 'silly'
  | 'settle'
  | 'rise'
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
  | 'jab'
  | 'highKick'
  | 'shove'
  | 'parry'
  | 'dodge'
  | 'dodgeL'
  | 'dodgeR'
  | 'choke'
  | 'choked'
  | 'stagger'
  | 'flung'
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
  ...(['soda', 'smoke', 'phone', 'text', 'photo', 'selfie', 'salute', 'thumb'] as const),
  ...(['nod', 'refuse'] as const),
]);
/** 這些一走動就不做了 */
const IDLING: ReadonlySet<Gesture> = new Set([
  ...(['dance', 'groove', 'silly', 'stretch', 'look', 'shift', 'land'] as const),
]);
/** 其他的要站好才能做 */
const isPlanted = (name: Gesture): boolean =>
  !ON_THE_MOVE.has(name) && !CARRIED.has(name) && !IDLING.has(name);
/** 站著不走的時候播什麼；倒地只播一次，停在最後一格 */
const HOLDS: Record<Posture, string> = {
  stand: 'idle',
  crouch: 'crouch',
  rest: 'sit',
  ground: 'ground',
  lean: 'lean',
  guard: 'guard',
  cower: 'cower',
  down: 'fall',
  lying: 'lying',
  block: 'block',
  table: 'table',
};
/** 這些姿勢不會動 */
const FIXED: ReadonlySet<Posture> = new Set([
  ...(['rest', 'ground', 'lean', 'cower', 'down', 'lying', 'block', 'table'] as const),
]);
/** 坐著、靠著休息，一走動就站起來 */
export const LOUNGING: ReadonlySet<Posture> = new Set(['rest', 'ground', 'lean']);
/** 坐著、靠著也能做：只有上半身在動 */
export const keepsSeat = (posture: Posture, gesture: Gesture): boolean =>
  LOUNGING.has(posture) && CARRIED.has(gesture);
const STILL = 0.6;
/** 游多快的時候動作照原速播 */
const PADDLE = { pace: 9, least: 0.7, most: 1.45, hover: 0.35 } as const;
/** 在水裡也能做的：只用到手 */
export const isCarried = (gesture: Gesture): boolean => CARRIED.has(gesture);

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
  /** 在水裡：游、潛；踩得到底是 null */
  swimming: 'swim' | 'dive' | null = null;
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
    return this.posture === 'down' || this.posture === 'lying';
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

  /** 坐著、靠著的時候只有上半身做 */
  private act(doing: Gesture): Cue {
    const { posture } = this;
    if (!keepsSeat(posture, doing)) return { clip: doing, rate: 1, once: true };
    return { clip: HOLDS[posture], rate: 1, once: false, upper: doing };
  }

  /** 划水；停下來就踩水，手還可以揮 */
  private paddle(stroke: 'swim' | 'dive', speed: number): Cue {
    if (speed > STILL) {
      const rate = Math.min(PADDLE.most, Math.max(PADDLE.least, speed / PADDLE.pace));
      return { clip: stroke, rate, once: false };
    }
    if (stroke === 'dive') return { clip: 'dive', rate: PADDLE.hover, once: false };
    const tread = { clip: 'tread', rate: 1, once: false };
    return this.doing && CARRIED.has(this.doing) ? { ...tread, upper: this.doing } : tread;
  }

  /** speed 是現在實際移動多快 */
  cue(speed: number, gait: Gait): Cue {
    return this.swimming && !this.down
      ? this.paddle(this.swimming, speed)
      : this.ashore(speed, gait);
  }

  private ashore(speed: number, gait: Gait): Cue {
    const { posture } = this;
    if (this.falling) return { clip: 'air', rate: 1, once: false };
    const moving = speed > STILL && !FIXED.has(posture);
    if (moving) this.stopIdling();
    const doing = this.doing;
    if (doing && !(moving && CARRIED.has(doing))) return this.act(doing);
    if (moving) {
      const steps = { clip: gait, rate: speed / RECORDED[gait], once: false };
      return doing ? { ...steps, upper: doing } : steps;
    }
    return { clip: HOLDS[posture], rate: 1, once: posture === 'down' };
  }
}
