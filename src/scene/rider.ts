import * as THREE from 'three';
import { ARM, LEG, reach } from './limbs';
import type { Figure } from './people/figure';
import type { Hold } from './routine';
import type { Spot } from './terrain';
import type { Mount } from './walker';

/** 坐在車上的哪裡，從車子中心的地面量；手握在哪。坐在車裡看不到人的就沒有 */
export interface Seating extends Mount {
  readonly seat: {
    readonly high: number;
    readonly back: number;
    /** 右手握把：往旁邊、往上、往前；左手對稱 */
    readonly grip: readonly [number, number, number];
    /** 腳踩在哪；沒寫就自然放著 */
    readonly pedal?: readonly [number, number, number];
  } | null;
  /** 下車站在哪 */
  readonly door: Spot;
}

const SIDES = ['L', 'R'] as const;

/** 坐好、手握好。每一格在身體的動作之後做 */
export function sitOn(figure: Figure, { at, heading, seat }: Seating): void {
  const { group } = figure;
  group.visible = seat !== null;
  if (!seat) return;
  const [ux, uz] = [Math.sin(heading), Math.cos(heading)];
  group.rotation.y = heading;
  group.position.x = at.x - ux * seat.back;
  group.position.z = at.z - uz * seat.back;
  const floor = group.position.y;
  group.position.y += seat.high;
  group.updateWorldMatrix(true, true);
  const spot = ([aside, high, ahead]: readonly [number, number, number], side: 'L' | 'R') => {
    // 面向前方時，左手在 +x 那邊
    const out = side === 'L' ? aside : -aside;
    const [x, z] = [at.x + ux * ahead + uz * out, at.z + uz * ahead - ux * out];
    return new THREE.Vector3(x, floor + high, z);
  };
  for (const side of SIDES) {
    reach(group, { limb: ARM, side, goal: spot(seat.grip, side) });
    if (seat.pedal) reach(group, { limb: LEG, side, goal: spot(seat.pedal, side) });
  }
}

/** 翻牆、攀住牆頭：手要真的扶在上面 */
export function hangOn({ group }: Figure, { left, right, firm }: Hold): void {
  group.updateWorldMatrix(true, true);
  const hands = [
    { side: 'L', at: left },
    { side: 'R', at: right },
  ] as const;
  for (const { side, at } of hands)
    if (at) reach(group, { limb: ARM, side, goal: new THREE.Vector3(...at), firm });
}
