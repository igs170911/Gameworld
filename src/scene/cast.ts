import type { Seat } from '../rules/types';

/** 模型裡做好的表情；最後三個是講話的嘴型 */
const SHAPES = ['blink', 'laugh', 'surprise', 'worry', 'angry', 'smile', 'aa', 'oh', 'ee'] as const;
export type Shape = (typeof SHAPES)[number];
export type Mood = 'laugh' | 'surprise' | 'worry' | 'angry' | 'calm';

const BLINK_TIME = 0.2;
const MOOD_TIME = 3;
/** 頭最多轉多少，抬頭和低頭多少 */
const TURN = { side: 1.05, up: 0.3, down: 0.5 } as const;
/** 臉部肌肉和脖子動得多快 */
const EASE = { face: 7, mouth: 22, neck: 4 } as const;
/** 平常嘴角帶一點笑 */
const FRIENDLY = 0.25;

/** 三個家人 */
export type Kin = 'uncle' | 'grandma' | 'cousin';
/** 街上的路人 */
export type Stranger = 'farmer' | 'auntie' | 'student' | 'driver' | 'vendor';
export type Who = Kin | Stranger;

export interface Spot3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** 閉眼多少，0 到 1。每個人的節奏不同，才不會一起眨 */
export function blinkAt(time: number, index: number): number {
  const every = 3.3 + index * 0.9;
  const phase = (time + index * 1.7) % every;
  return phase < BLINK_TIME ? Math.sin((phase / BLINK_TIME) * Math.PI) : 0;
}

/** 說話時的嘴型：三種輪流，看起來像一個字一個字講 */
function mouthAt(time: number): { aa: number; oh: number; ee: number } {
  const beat = Math.abs(Math.sin(time * 9.5)) * (0.6 + 0.4 * Math.sin(time * 3.7));
  const vowel = Math.sin(time * 5.3);
  const aa = Math.max(0.25, 1 - Math.abs(vowel) * 1.4);
  return {
    aa: beat * aa * 0.6,
    oh: beat * Math.max(0, vowel) * 0.7,
    ee: beat * Math.max(0, -vowel),
  };
}

const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/** 頭想轉去哪裡：相對於身體的左右、上下（弧度）；will 是多認真看，0 就照動作自己動 */
export interface Gaze {
  yaw: number;
  pitch: number;
  will: number;
}

/** 一個人的心情、嘴巴和在看誰。沒有畫面，可以直接測試 */
export class Actor {
  readonly shapes: Record<Shape, number>;
  readonly gaze: Gaze = { yaw: 0, pitch: 0, will: 0 };
  /** 頭現在在哪 */
  whereabouts: Spot3;
  /** 身體現在面向哪裡 */
  facing: number;
  mood: Mood = 'calm';
  private moodLeft = 0;
  private talkLeft = 0;
  private target: Spot3 | null = null;

  constructor(
    readonly name: Who,
    readonly seat: Seat,
    /** 坐著時面向的角度，和椅子的位置（y 是坐著時頭的高度） */
    readonly home: Spot3 & { readonly heading: number },
  ) {
    this.whereabouts = home;
    this.facing = home.heading;
    this.shapes = Object.fromEntries(SHAPES.map((shape) => [shape, 0])) as Record<Shape, number>;
  }

  /** 正在看誰 */
  get watching(): Spot3 | null {
    return this.target;
  }

  get talking(): boolean {
    return this.talkLeft > 0;
  }

  feel(mood: Mood, seconds = MOOD_TIME): void {
    this.mood = mood;
    this.moodLeft = seconds;
  }

  talk(seconds: number): void {
    this.talkLeft = seconds;
  }

  /** 看著某個地方；null 就看回牌桌 */
  lookAt(target: Spot3 | null): void {
    this.target = target;
  }

  update(time: number, dt: number): void {
    this.moodLeft = Math.max(0, this.moodLeft - dt);
    this.talkLeft = Math.max(0, this.talkLeft - dt);
    if (this.moodLeft === 0) this.mood = 'calm';
    const goal: Partial<Record<Shape, number>> = this.talking ? mouthAt(time) : {};
    if (this.mood === 'calm') goal.smile = FRIENDLY;
    else goal[this.mood] = 1;
    for (const shape of SHAPES) {
      const quick = shape === 'aa' || shape === 'oh' || shape === 'ee';
      const ease = 1 - Math.exp(-dt * (quick ? EASE.mouth : EASE.face));
      this.shapes[shape] += ((goal[shape] ?? 0) - this.shapes[shape]) * ease;
    }
    this.shapes.blink = blinkAt(time, this.seat);
    this.turnHead(1 - Math.exp(-dt * EASE.neck));
  }

  private turnHead(ease: number): void {
    const { gaze, whereabouts, target } = this;
    let will = 0;
    if (target) {
      const [dx, dz] = [target.x - whereabouts.x, target.z - whereabouts.z];
      const turn = Math.atan2(dx, dz) - this.facing;
      const near = Math.atan2(Math.sin(turn), Math.cos(turn));
      // 人在正後方就不硬轉，不然脖子會扭斷
      if (Math.abs(near) < 2) {
        const rise = Math.atan2(target.y - whereabouts.y, Math.hypot(dx, dz));
        will = 1;
        gaze.yaw += (clamp(near, -TURN.side, TURN.side) - gaze.yaw) * ease;
        gaze.pitch += (clamp(rise, -TURN.down, TURN.up) - gaze.pitch) * ease;
      }
    }
    gaze.will += (will - gaze.will) * ease;
  }
}
