import * as THREE from 'three';
import { GREEN, WHITE } from '../art/palette';
import { Sculpt } from './sculpt';

const PEEL = '#ee8a1d';
const WEDGES = 5;

function plate(): THREE.Mesh {
  const s = new Sculpt();
  s.tube([0.75, 0.55, 0.12], WHITE, { at: [0, 0.07, 0] });
  for (const a of [0, 2.1, 4.2]) {
    const [x, z] = [Math.cos(a) * 0.36, Math.sin(a) * 0.36];
    s.ball(0.33, PEEL, { at: [x, 0.42, z], stretch: [1, 0.88, 1] });
    s.ball(0.05, GREEN, { at: [x, 0.71, z] });
  }
  return s.mesh('glossy');
}

function segments(): THREE.Mesh {
  const s = new Sculpt();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const at = [Math.cos(a) * 0.13, 0.95, Math.sin(a) * 0.13] as const;
    s.ball(0.16, '#ffab3d', { at, turn: [0, -a, 0], stretch: [1, 1.6, 0.62] });
  }
  return s.mesh('glossy');
}

/** 一片果皮，掛在底部的轉軸上，剝開時往外倒 */
function peelWedge(index: number): { hinge: THREE.Group; skin: THREE.Mesh } {
  const wedge = new THREE.SphereGeometry(0.33, 8, 12, 0, (Math.PI * 2) / WEDGES);
  const skin = new Sculpt().add(wedge, PEEL, { at: [0, 0.33, 0] }).mesh('glossy');
  const hinge = new THREE.Group();
  hinge.position.y = 0.63;
  hinge.rotation.y = (index * Math.PI * 2) / WEDGES;
  hinge.add(skin);
  return { hinge, skin };
}

export interface Oranges {
  readonly group: THREE.Group;
  readonly poke: () => void;
  readonly update: (dt: number) => void;
}

/** 一盤橘子；點一下，最上面那顆會剝開 */
export function buildOranges(): Oranges {
  const group = new THREE.Group();
  group.position.set(-1.88, 0, -3.7);
  group.scale.setScalar(0.75);
  const wedges = Array.from({ length: WEDGES }, (_, i) => peelWedge(i));
  group.add(plate(), segments(), ...wedges.map((w) => w.hinge));
  // 球面切片的中線在 -x 往 +z 轉半片的方向，轉軸跟它垂直
  const middle = Math.PI / WEDGES;
  const axis = new THREE.Vector3(Math.sin(middle), 0, Math.cos(middle));
  let open = 0;
  let goal = 0;
  return {
    group,
    poke: () => {
      goal = 1 - goal;
    },
    update: (dt) => {
      open += (goal - open) * Math.min(1, dt * 5);
      for (const { skin } of wedges) skin.setRotationFromAxisAngle(axis, open * 1.5);
    },
  };
}
