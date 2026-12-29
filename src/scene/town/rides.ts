import type { Seating } from '../rider';

export type RideKind = 'scooter' | 'sedan' | 'pickup' | 'bicycle';

export interface RideSpec {
  /** 長和寬的一半 */
  readonly half: readonly [number, number];
  readonly high: number;
  /** 最快每秒多少、加速多快、轉彎多快、轉彎時車身傾斜多少 */
  readonly top: number;
  readonly pull: number;
  readonly turn: number;
  readonly lean: number;
  /** 騎的時候鏡頭看多高、離多遠 */
  readonly head: number;
  readonly distance: number;
  readonly seat: Seating['seat'];
  /** 踢了會叫 */
  readonly alarm: boolean;
}

export const RIDES: Readonly<Record<RideKind, RideSpec>> = {
  scooter: {
    half: [9.2, 3.4],
    high: 11,
    top: 120,
    pull: 46,
    turn: 1.5,
    lean: 0.42,
    head: 9.5,
    distance: 30,
    seat: { high: 3.1, back: 1.6, grip: [3, 9.6, 3.6] },
    alarm: false,
  },
  bicycle: {
    half: [8.6, 2.8],
    high: 10.5,
    top: 62,
    pull: 26,
    turn: 1.7,
    lean: 0.3,
    head: 10.5,
    distance: 28,
    seat: { high: 4.4, back: 2.2, grip: [2.6, 9.8, 3.4], pedal: [1.1, 2.4, 0.6] },
    alarm: false,
  },
  sedan: {
    half: [23.2, 9.4],
    high: 14.5,
    top: 170,
    pull: 52,
    turn: 1,
    lean: -0.03,
    head: 11,
    distance: 62,
    seat: null,
    alarm: true,
  },
  pickup: {
    half: [17, 8.4],
    high: 18.1,
    top: 130,
    pull: 40,
    turn: 0.9,
    lean: -0.04,
    head: 14,
    distance: 68,
    seat: null,
    alarm: true,
  },
};

interface Parking {
  readonly kind: RideKind;
  /** 沿路幾公尺、離路中線幾公尺 */
  readonly ahead: number;
  readonly aside: number;
  /** 車頭跟路的方向差多少，0 是順著路 */
  readonly turn: number;
  readonly tint: string;
  /** 多舊：0 到 1，沒寫就是新的 */
  readonly worn?: number;
}

/** 路邊停了哪些車 */
export const PARKED: readonly Parking[] = [
  { kind: 'scooter', ahead: -2.1, aside: -4.95, turn: -1.5, tint: '#c23b30' },
  { kind: 'scooter', ahead: 0.3, aside: -5.05, turn: 0.35, tint: '#8f959b' },
  { kind: 'sedan', ahead: 13.2, aside: -4.85, turn: 0.02, tint: '#ffffff' },
  { kind: 'sedan', ahead: 9.6, aside: -10.4, turn: 3.1, tint: '#17181c' },
  { kind: 'bicycle', ahead: 21.2, aside: 6.4, turn: -1.4, tint: '#ffffff' },
  { kind: 'sedan', ahead: 25.8, aside: 12.4, turn: 1.9, tint: '#8c2f2a' },
  { kind: 'sedan', ahead: 54.5, aside: 4.45, turn: 0, tint: '#4a5562' },
  // 小廟旁邊那台放很久的老機車
  { kind: 'scooter', ahead: 68.3, aside: -6.9, turn: -1.05, tint: '#3f7f86', worn: 1 },
  { kind: 'scooter', ahead: 188.3, aside: 4.95, turn: -1.2, tint: '#9c2a2e', worn: 0.45 },
  { kind: 'scooter', ahead: 251.8, aside: -7.4, turn: 1.5, tint: '#5a7fa8' },
  { kind: 'scooter', ahead: 255, aside: -7.6, turn: 1.5, tint: '#6d8f6a', worn: 0.7 },
  { kind: 'pickup', ahead: 286.8, aside: -5.3, turn: 0.03, tint: '#ffffff' },
];
