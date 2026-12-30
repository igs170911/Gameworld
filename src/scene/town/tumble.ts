import * as THREE from 'three';
import type { Dice } from '../../street/dice';

/** 滾幾秒才停 */
export const TUMBLE = 1.5;
/** 骰子多大 */
export const SIZE = 0.32;
/** 停下來以後四顆的位置 */
const NEST = [
  [-0.25, -0.21],
  [0.22, -0.26],
  [-0.21, 0.25],
  [0.26, 0.21],
] as const;
/** 剛丟進去繞著碗轉的半徑、轉幾圈、彈多高 */
const SPIN = { wide: 0.75, laps: 1.6, high: 1.5, turns: 15 } as const;

/** 每一面在骰子上朝哪；對面加起來都是七 */
export const FACES: readonly THREE.Vector3[] = [
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(0, -1, 0),
];
const UP = new THREE.Vector3(0, 1, 0);

/** 停下來的時候這一點朝上，轉多少都可以 */
function resting(value: number, yaw: number): THREE.Quaternion {
  const upward = new THREE.Quaternion().setFromUnitVectors(FACES[value - 1] ?? UP, UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(upward);
}

export interface Rest {
  readonly position: THREE.Vector3;
  readonly turn: THREE.Quaternion;
}

/** 丟進碗裡第幾秒，每顆骰子在哪、怎麼轉；停下來一定是 dice 這幾點 */
export function tumble(dice: Dice, seconds: number): readonly Rest[] {
  const left = 1 - Math.min(1, seconds / TUMBLE);
  return dice.map((value, i) => {
    const [x, z] = NEST[i] ?? [0, 0];
    const angle = i * 1.7 + left * left * SPIN.laps * Math.PI * 2;
    const wide = Math.min(1, left * 1.4) * SPIN.wide;
    // 越彈越低
    const hop =
      Math.abs(Math.cos((1 - left) * Math.PI * (3.5 + i * 0.4))) * left * left * SPIN.high;
    // 靠著碗邊的時候比較高
    const rim = (wide / SPIN.wide) ** 2 * 0.3;
    const axis = new THREE.Vector3(
      Math.sin(i * 2.1),
      Math.cos(i * 3.3),
      Math.cos(i * 1.3),
    ).normalize();
    const whirl = new THREE.Quaternion().setFromAxisAngle(axis, left * left * SPIN.turns);
    return {
      position: new THREE.Vector3(
        x * (1 - left) + Math.cos(angle) * wide,
        SIZE / 2 + rim + hop,
        z * (1 - left) + Math.sin(angle) * wide,
      ),
      turn: whirl.multiply(resting(value, i * 1.3 + value * 0.7)),
    };
  });
}
