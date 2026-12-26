/** 眼睛固定在座位上，只轉頭。環景圖就是從這一點算出來的，移動眼睛會穿幫 */
export const EYE = [0, 10.5, 9] as const;
/** 環景圖涵蓋的角度：左右各 lon 度，上下從 low 到 high 度。跟 art/render/pano.py 一致 */
export const PANORAMA = { lon: 80, low: -88, high: 38 } as const;

export type ViewMode = 'title' | 'seat' | 'room';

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
export interface Framing {
  readonly pitch: number;
  readonly spread: number;
  readonly yawLimit: number;
  /** 還能往上、往下轉多少 */
  readonly up: number;
  readonly down: number;
}

/** 一定要看得到的範圍：仰角從 low 到 high 度，side 是左右半寬的正切 */
interface Subject {
  readonly high: number;
  readonly low: number;
  readonly side: number;
}

const SUBJECTS: Record<ViewMode, Subject> = {
  seat: { high: -18, low: -66, side: 0.43 },
  title: { high: -16, low: -70, side: 0.52 },
  room: { high: 20, low: -44, side: 0.52 },
};
/** 橫拿手機很矮，只顧牌桌，人頭被切到沒關係 */
const SHORT = { free: 300, subject: { high: -26, low: -62, side: 0.43 } };
const MIN_FREE = 120;
const MAX_SPREAD = 1.05;
const TILT = { title: 6, seat: 14, room: 12 } as const;

export const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** 從眼睛看出去，某個角度（度）的方向。經度往右為正，緯度往上為正 */
export function direction(lon: number, lat: number): [number, number, number] {
  const [a, b] = [radians(lon), radians(lat)];
  return [Math.cos(b) * Math.sin(a), Math.sin(b), -Math.cos(b) * Math.cos(a)];
}

export function anglesOf([x, y, z]: readonly [number, number, number]): [number, number] {
  const degrees = 180 / Math.PI;
  return [Math.atan2(x, -z) * degrees, Math.atan2(y, Math.hypot(x, z)) * degrees];
}

/** 決定視角多廣，才能讓該看到的東西剛好塞進沒被擋住的範圍 */
export function frameView(mode: ViewMode, size: Size, insets: Insets): Framing {
  const covered = mode === 'seat' ? insets.top + insets.bottom : 0;
  const free = Math.max(MIN_FREE, size.height - covered);
  const subject = mode === 'seat' && free < SHORT.free ? SHORT.subject : SUBJECTS[mode];
  const aspect = size.width / size.height;
  const byHeight = (Math.tan(radians((subject.high - subject.low) / 2)) * size.height) / free;
  const spread = Math.min(MAX_SPREAD, Math.max(byHeight, subject.side / aspect));
  const reach = radians(PANORAMA.lon) - Math.atan(spread * aspect);
  const pitch = radians((subject.high + subject.low) / 2);
  const headroom = radians(PANORAMA.high) - Math.atan(spread) - pitch;
  return {
    pitch,
    spread,
    yawLimit: Math.max(0, reach),
    up: Math.max(0, Math.min(radians(TILT[mode]), headroom)),
    down: radians(TILT[mode]),
  };
}
