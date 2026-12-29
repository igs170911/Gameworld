import type { Posture } from './people/performer';
/** 坐在位子上時眼睛的位置 */
export const EYE = [0, 10.5, 9] as const;

export type ViewMode = 'title' | 'seat' | 'walk';

/** 上下被操作介面蓋住的高度 */
export interface Insets {
  readonly top: number;
  readonly bottom: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** 看哪裡、看多廣。角度是弧度，spread 是畫面半高的正切 */
interface Framing {
  readonly pitch: number;
  readonly spread: number;
}

/** 一定要看得到的範圍：仰角從 low 到 high 度，side 是左右半寬的正切 */
interface Subject {
  readonly high: number;
  readonly low: number;
  readonly side: number;
}

const SUBJECTS: Record<ViewMode, Subject> = {
  seat: { high: -15, low: -66, side: 0.56 },
  title: { high: -16, low: -70, side: 0.58 },
  walk: { high: 14, low: -42, side: 0.42 },
};
/** 橫拿手機很矮：桌子靠自己這邊可以少看一點，但家人的表情一定要看得到 */
const SHORT = { free: 300, subject: { high: -13, low: -57, side: 0.43 } };
const MIN_FREE = 120;
const MAX_SPREAD = 1.05;

export const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** 決定視角多廣，才能讓該看到的東西剛好塞進沒被擋住的範圍 */
export function frameView(mode: ViewMode, size: Size, insets: Insets): Framing {
  const covered = mode === 'seat' ? insets.top + insets.bottom : 0;
  const free = Math.max(MIN_FREE, size.height - covered);
  const subject = mode === 'seat' && free < SHORT.free ? SHORT.subject : SUBJECTS[mode];
  const byHeight = (Math.tan(radians((subject.high - subject.low) / 2)) * size.height) / free;
  const byWidth = (subject.side * size.height) / size.width;
  return {
    pitch: radians((subject.high + subject.low) / 2),
    spread: Math.min(MAX_SPREAD, Math.max(byHeight, byWidth)),
  };
}

/** 頭的高度，鏡頭繞著這裡轉。地板在 -7.2 */
export const HEAD: Record<Posture, number> = {
  stand: 8.9,
  guard: 8.9,
  crouch: 5,
  rest: 5.4,
  ground: 1.8,
  lean: 8.6,
  cower: 5,
  down: 3,
  lying: 3,
  block: 8.5,
  table: 5.4,
};
