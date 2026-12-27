import type { Seat } from '../rules/types';

/** 順序跟 render/export.py 的 MOODS 一致 */
const SHAPES = ['blink', 'laugh', 'surprise', 'worry', 'talk'] as const;
export type Mood = 'laugh' | 'surprise' | 'worry' | 'calm';

const BLINK_TIME = 0.2;
const MOOD_TIME = 3;
const TURN_LIMIT = 1.05;

/** 模型檔裡三個家人的名字 */
export type Who = 'uncle' | 'grandma' | 'cousin';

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

/** 說話時嘴巴的開合，看起來像一個字一個字講 */
const mouthAt = (time: number): number =>
  Math.abs(Math.sin(time * 9.5)) * (0.55 + 0.45 * Math.sin(time * 3.7));

/** 一個家人的表情、嘴巴和頭的方向。數字直接餵給著色器 */
export class Actor {
  /** 依 SHAPES 的順序，0 到 1 */
  readonly shapes = SHAPES.map(() => 0);
  /** 轉頭：左右、上下（弧度） */
  readonly turn = { x: 0, y: 0 };
  /** 坐著時的模型；站起來就先藏起來 */
  readonly bodies: { visible: boolean }[] = [];
  /** 頭現在在哪；坐著的時候就是脖子的位置 */
  whereabouts: Spot3;
  private mood: Mood = 'calm';
  private moodLeft = 0;
  private talkLeft = 0;
  private target: Spot3 | null = null;

  constructor(
    readonly name: Who,
    readonly seat: Seat,
    /** 臉朝向的角度，和脖子的位置 */
    readonly facing: number,
    readonly neck: Spot3,
  ) {
    this.whereabouts = neck;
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
    const mood = this.moodLeft > 0 ? this.mood : 'calm';
    const ease = 1 - Math.exp(-dt * 7);
    SHAPES.forEach((shape, i) => {
      const before = this.shapes[i] ?? 0;
      if (shape === 'blink') this.shapes[i] = blinkAt(time, this.seat);
      else if (shape === 'talk') this.shapes[i] = this.talkLeft > 0 ? mouthAt(time) : before * 0.8;
      else this.shapes[i] = before + ((shape === mood ? 1 : 0) - before) * ease;
    });
    this.turnHead(time, 1 - Math.exp(-dt * 4));
  }

  private turnHead(time: number, ease: number): void {
    const idle = Math.sin(time * 0.5 + this.seat * 2) * 0.07;
    let [yaw, pitch] = [idle, 0];
    if (this.target) {
      const { x, y, z } = this.target;
      const [dx, dy, dz] = [x - this.neck.x, y - this.neck.y, z - this.neck.z];
      const turn = Math.atan2(dx, dz) - this.facing;
      const near = Math.atan2(Math.sin(turn), Math.cos(turn));
      // 人在正後方就不硬轉，不然脖子會扭斷
      if (Math.abs(near) < 2) yaw = Math.min(TURN_LIMIT, Math.max(-TURN_LIMIT, near));
      pitch = Math.min(0.25, Math.max(-0.2, 0.42 - Math.atan2(dy, Math.hypot(dx, dz))));
    }
    this.turn.x += (yaw - this.turn.x) * ease;
    this.turn.y += (pitch - this.turn.y) * ease;
  }
}
