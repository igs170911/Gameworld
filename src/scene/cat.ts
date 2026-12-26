import * as THREE from 'three';
import { INK, MUSTARD, PINK, WHITE } from '../art/palette';
import { FLOOR, ROOM } from './room';
import { Sculpt } from './sculpt';

const FUR = '#e39a45';
const GROUND = new THREE.Vector3(-6.6, FLOOR, 3.6);
const BENCH = new THREE.Vector3(-ROOM.halfWidth + 1.8, FLOOR + 2.05, -1.4);

function sculptCat(): THREE.Mesh {
  const s = new Sculpt();
  s.ball(0.72, FUR, { at: [0, 0.72, -0.1], stretch: [0.9, 1, 1.05] });
  s.ball(0.4, WHITE, { at: [0, 0.68, 0.38], stretch: [0.9, 1.2, 0.7] });
  s.ball(0.55, FUR, { at: [0, 1.68, 0.18], stretch: [1.1, 0.95, 0.95] });
  for (const x of [-1, 1]) {
    const ear = new THREE.ConeGeometry(0.2, 0.42, 4);
    s.add(ear, FUR, { at: [x * 0.36, 2.18, 0.12], turn: [0, 0.8, -x * 0.25] });
    s.ball(0.08, INK, { at: [x * 0.21, 1.74, 0.67] });
    s.rod([x * 0.24, 0.6, 0.45], [x * 0.24, 0.12, 0.6], 0.14, FUR);
    s.ball(0.17, WHITE, { at: [x * 0.24, 0.12, 0.7] });
    s.ball(0.13, WHITE, { at: [x * 0.09, 1.57, 0.67] });
  }
  s.ball(0.05, PINK, { at: [0, 1.65, 0.79] });
  for (const z of [-0.5, -0.2, 0.1]) {
    s.ring([0.68, 0.05, 2], '#b9692a', { at: [0, 0.78, z - 0.1], turn: [0, 0, 0.57] });
  }
  s.ball(0.12, MUSTARD, { at: [0, 1.2, 0.62] });
  return s.mesh();
}

export interface Cat {
  readonly group: THREE.Group;
  readonly poke: () => void;
  readonly update: (time: number, dt: number) => void;
}

/** 橘貓：點牠會在地上和長椅之間跳 */
export function buildCat(): Cat {
  const group = new THREE.Group();
  const tail = new THREE.Group();
  tail.position.set(0, 0.35, -0.75);
  tail.add(
    new Sculpt()
      .rod([0, 0, 0], [0.5, 0.25, -0.5], 0.11, FUR)
      .rod([0.5, 0.25, -0.5], [0.55, 0.8, -0.6], 0.1, FUR)
      .mesh(),
  );
  group.add(sculptCat(), tail);
  group.position.copy(GROUND);
  let progress = 0;
  let goal = 0;
  return {
    group,
    poke: () => {
      goal = 1 - goal;
    },
    update: (time, dt) => {
      const step = Math.sign(goal - progress) * dt * 1.6;
      progress = THREE.MathUtils.clamp(progress + step, 0, 1);
      group.position.lerpVectors(GROUND, BENCH, progress);
      group.position.y += Math.sin(progress * Math.PI) * 1.8;
      group.rotation.y = 1.1;
      tail.rotation.y = Math.sin(time * 1.3) * 0.5;
    },
  };
}
