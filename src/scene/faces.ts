import type { Seat } from '../rules/types';

/** 每個人的頭在環景圖的哪裡（度），依座位 1、2、3。跟 art/render/heads.py 一致 */
export const HEADS = [
  { lon: 19.5, lat: -25.9 },
  { lon: 0.4, lat: -25.6 },
  { lon: -20, lat: -28.7 },
] as const;
export const HEAD_SIZE = { width: 11, height: 13 } as const;

const BLINK_TIME = 0.2;
const SMILE_TIME = 2.4;
const SMILE_SPEED = 6;

/** 閉眼多少，0 到 1。每個人的節奏不同，才不會一起眨 */
export function blinkAt(time: number, index: number): number {
  const every = 3.3 + index * 0.9;
  const phase = (time + index * 1.7) % every;
  return phase < BLINK_TIME ? Math.sin((phase / BLINK_TIME) * Math.PI) : 0;
}

/** 看的方向（度）落在誰臉上 */
export function headAt(lon: number, lat: number): Seat | null {
  const index = HEADS.findIndex(
    (head) =>
      Math.abs(lon - head.lon) < HEAD_SIZE.width / 2 &&
      Math.abs(lat - head.lat) < HEAD_SIZE.height / 2,
  );
  return index < 0 ? null : index + 1;
}

/** 三個人現在的表情。數值直接餵給著色器 */
export class Faces {
  readonly blink = [0, 0, 0];
  readonly smile = [0, 0, 0];
  private readonly left = [0, 0, 0];

  /** 讓某個人笑一下；自己（座位 0）沒有臉可以笑 */
  cheer(seat: Seat, seconds = SMILE_TIME): void {
    if (seat > 0) this.left[seat - 1] = seconds;
  }

  update(time: number, dt: number): void {
    const ease = 1 - Math.exp(-dt * SMILE_SPEED);
    this.left.forEach((left, i) => {
      const before = this.smile[i] ?? 0;
      this.left[i] = Math.max(0, left - dt);
      this.smile[i] = before + ((left > 0 ? 1 : 0) - before) * ease;
      this.blink[i] = blinkAt(time, i);
    });
  }
}
