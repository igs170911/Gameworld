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
  { kind: 'scooter', ahead: -4.2, aside: -6.1, turn: -1.52, tint: '#5a7fa8' },
  { kind: 'scooter', ahead: -5.5, aside: -6, turn: -1.6, tint: '#c23b30' },
  { kind: 'scooter', ahead: 9.9, aside: 8.6, turn: -1.55, tint: '#ffffff' },
  { kind: 'sedan', ahead: 9.6, aside: -6.6, turn: 0.02, tint: '#ffffff' },
  { kind: 'pickup', ahead: 20, aside: 13, turn: -1.5, tint: '#ffffff' },
  { kind: 'bicycle', ahead: 23.6, aside: 10, turn: -1.4, tint: '#ffffff' },
  { kind: 'sedan', ahead: 60.6, aside: -13, turn: 1.7, tint: '#7d8a94' },
  // 小廟旁邊那台放很久的老機車
  { kind: 'scooter', ahead: 68.3, aside: -6.9, turn: -1.05, tint: '#3f7f86', worn: 1 },
  { kind: 'scooter', ahead: 231, aside: 6.6, turn: -1.4, tint: '#d9a13a', worn: 0.45 },
  { kind: 'scooter', ahead: 245.6, aside: 7.4, turn: -1.6, tint: '#ffffff' },
  { kind: 'scooter', ahead: 256, aside: -7.6, turn: 1.5, tint: '#6d8f6a', worn: 0.7 },
  { kind: 'sedan', ahead: 249, aside: 7, turn: 3.1, tint: '#8c2f2a' },
];
