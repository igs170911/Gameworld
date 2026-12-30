import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Dice } from '../../street/dice';
import { dye } from './litter';
import { paint } from './paint';
import type { Weather } from './surface';
import { FACES, SIZE, TUMBLE, tumble } from './tumble';

const BONE = [0.82, 0.8, 0.72] as const;
const RED = [0.7, 0.03, 0.03] as const;
const BLACK = [0.02, 0.02, 0.025] as const;
/** 一到六點，點在面上的哪裡 */
const PIPS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [
    [-1, -1],
    [1, 1],
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ],
  [
    [-1, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [1, 1],
  ],
];
/** 一點的紅點特別大；點離中間多遠 */
const DOT = { one: 0.24, other: 0.105, apart: 0.25 } as const;
const FRONT = new THREE.Vector3(0, 0, 1);

/** 某一面上的點 */
function pipsOn(value: number): THREE.BufferGeometry[] {
  const toward = FACES[value - 1] ?? FRONT;
  const turn = new THREE.Quaternion().setFromUnitVectors(FRONT, toward);
  const color = value === 1 || value === 4 ? RED : BLACK;
  const radius = (value === 1 ? DOT.one : DOT.other) * SIZE;
  return (PIPS[value - 1] ?? []).map(([x, y]) => {
    const dot = new THREE.CircleGeometry(radius, 12);
    dot.translate(x * DOT.apart * SIZE, y * DOT.apart * SIZE, SIZE / 2 + 0.002);
    return dye(dot.applyQuaternion(turn), color);
  });
}

function shape(): THREE.BufferGeometry {
  const body = dye(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 2, SIZE * 0.13), BONE);
  const parts = [body, ...FACES.flatMap((_, i) => pipsOn(i + 1))];
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
}

/** 碗裡的四顆骰子 */
export class Cubes {
  readonly group = new THREE.Group();
  private readonly cubes: readonly THREE.Mesh[];
  private dice: Dice = [1, 4, 4, 6];
  private since = TUMBLE;
  private done: (() => void) | null = null;

  constructor(weather: Weather) {
    const [geometry, material] = [shape(), paint(weather)];
    this.cubes = [0, 1, 2, 3].map(() => new THREE.Mesh(geometry, material));
    this.group.add(...this.cubes);
    this.place();
  }

  /** 丟進碗裡；停下來才通知 */
  roll(dice: Dice, done: () => void): void {
    [this.dice, this.since, this.done] = [dice, 0, done];
  }

  update(dt: number): void {
    if (this.since >= TUMBLE) return;
    this.since += dt;
    this.place();
    if (this.since < TUMBLE) return;
    const { done } = this;
    this.done = null;
    done?.();
  }

  private place(): void {
    tumble(this.dice, this.since).forEach(({ position, turn }, i) => {
      this.cubes[i]?.position.copy(position);
      this.cubes[i]?.quaternion.copy(turn);
    });
  }
}
