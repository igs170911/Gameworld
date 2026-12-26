import * as THREE from 'three';
import { BROWN, GREY, INK, MUSTARD, PINK, RED, WHITE } from '../art/palette';
import { SEAT_ANGLES, seatPoint } from './layout';
import { Sculpt } from './sculpt';

/** 人物的正面朝 +z，坐下後桌面在 y = 0 */
interface Look {
  readonly skin: string;
  readonly shirt: string;
  readonly sleeve: string;
  readonly dress: (body: Sculpt) => void;
  readonly hair: (head: Sculpt) => void;
}

const grandma: Look = {
  skin: '#f0c39a',
  shirt: '#7d4a8f',
  sleeve: '#7d4a8f',
  dress: (s) => {
    for (let i = 0; i < 16; i++) {
      const a = -1.2 + (i % 4) * 0.8;
      const y = -1.7 + Math.floor(i / 4) * 0.55;
      s.ball(0.13, i % 2 ? PINK : MUSTARD, { at: [Math.sin(a) * 1.17, y, Math.cos(a) * 0.93] });
    }
  },
  hair: (s) => {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const up = 0.02 + (i / 26) * 0.95;
      const r = Math.sqrt(1 - up * up) * 0.98;
      const z = Math.sin(a) * r;
      if (z > 0.45 && up < 0.62) continue;
      s.ball(0.33, '#c9c6bf', { at: [Math.cos(a) * r, up + 0.12, z - 0.12] });
    }
    for (const x of [-0.36, 0.36]) s.ring([0.26, 0.035, 7], RED, { at: [x, 0.03, 0.96] });
    s.rod([-0.1, 0.05, 1], [0.1, 0.05, 1], 0.03, RED);
  },
};

const uncle: Look = {
  skin: '#d99f6c',
  shirt: WHITE,
  sleeve: '#d99f6c',
  dress: (s) => {
    s.ring([0.46, 0.05, 7], MUSTARD, { at: [0, 0.32, 0.2], turn: [1.1, 0, 0] });
  },
  hair: (s) => {
    s.ball(1.03, '#2f7d5b', { at: [0, 0.22, -0.04], stretch: [1, 0.86, 1] });
    s.tube([0.72, 0.78, 0.09], '#26664a', { at: [0, 0.38, 0.72], turn: [0.16, 0, 0] });
    s.box([0.62, 0.13, 0.14], INK, { at: [0, -0.3, 0.95] });
  },
};

const cousin: Look = {
  skin: '#f6cfa6',
  shirt: MUSTARD,
  sleeve: MUSTARD,
  dress: (s) => {
    s.ball(0.34, RED, { at: [0, -0.7, 0.86], stretch: [1, 1, 0.3] });
  },
  hair: (s) => {
    s.ball(1.05, '#3a2016', { at: [0, 0.2, -0.16] });
    for (const x of [-1, 1]) {
      s.ball(0.17, RED, { at: [x * 1.02, 0.34, -0.1] });
      s.ball(0.42, '#3a2016', { at: [x * 1.32, 0.02, -0.12], stretch: [0.8, 1.5, 0.8] });
    }
    for (const x of [-0.5, 0, 0.5]) s.ball(0.32, '#3a2016', { at: [x, 0.62, 0.66] });
  },
};

const LOOKS: readonly (Look | null)[] = [null, uncle, grandma, cousin];

function buildBody(look: Look): THREE.Mesh {
  const s = new Sculpt();
  s.ball(1.2, look.shirt, { at: [0, -1.2, 0], stretch: [1, 1.35, 0.78] });
  s.tube([0.34, 0.4, 0.6], look.skin, { at: [0, 0.55, 0] });
  for (const x of [-1, 1]) {
    s.ball(0.42, look.shirt, { at: [x * 0.98, -0.05, 0] });
    s.rod([x * 1.08, -0.15, 0.05], [x * 1.25, -0.75, 0.75], 0.27, look.sleeve);
    s.rod([x * 1.25, 0.2, 0.95], [x * 0.75, 0.32, 2.1], 0.21, look.skin);
    s.rod([x * 1.25, -0.75, 0.75], [x * 1.25, 0.2, 0.95], 0.23, look.sleeve);
    s.ball(0.27, look.skin, { at: [x * 0.7, 0.36, 2.25] });
    s.rod([x * 0.55, -2.4, 0.2], [x * 0.7, -2.4, 1.5], 0.42, '#3d4a63');
  }
  look.dress(s);
  return s.mesh();
}

function buildHead(look: Look): THREE.Group {
  const s = new Sculpt();
  s.ball(1, look.skin, { at: [0, 0, 0], stretch: [1, 0.97, 0.94] });
  s.ball(0.13, look.skin, { at: [0, -0.12, 0.97] });
  for (const x of [-1, 1]) {
    s.ball(0.2, look.skin, { at: [x * 0.98, -0.05, 0] });
    s.ball(0.11, INK, { at: [x * 0.36, 0.05, 0.88] });
    s.ball(0.035, WHITE, { at: [x * 0.36 + 0.04, 0.1, 0.98] });
    s.ball(0.15, PINK, { at: [x * 0.55, -0.26, 0.76], stretch: [1, 0.7, 0.4] });
    s.rod([x * 0.24, 0.4, 0.89], [x * 0.52, 0.3, 0.84], 0.035, look === grandma ? GREY : BROWN);
  }
  s.ring([0.24, 0.045, Math.PI], '#9c2f22', { at: [0, -0.36, 0.86], turn: [-0.25, 0, Math.PI] });
  look.hair(s);
  const head = new THREE.Group();
  head.add(s.mesh());
  head.position.y = 1.65;
  return head;
}

export interface Person {
  readonly group: THREE.Group;
  /** 名牌要掛的地方 */
  readonly tag: THREE.Vector3;
  readonly update: (time: number, active: boolean, happy: boolean) => void;
}

export function buildPerson(seat: number): Person {
  const look = LOOKS[seat];
  if (!look) throw new RangeError(`${seat} 號座位沒有電腦玩家`);
  const [x, z] = seatPoint(seat, 6.2);
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = -(SEAT_ANGLES[seat] ?? 0);
  const head = buildHead(look);
  group.add(buildBody(look), head);
  let lean = 0;
  return {
    group,
    tag: new THREE.Vector3(x, 3.15, z),
    update: (time, active, happy) => {
      lean += ((active ? 1 : 0) - lean) * 0.08;
      head.rotation.set(0.18 + lean * 0.16, Math.sin(time * 0.6 + seat * 2) * 0.12 * (1 - lean), 0);
      head.position.y = 1.65 + Math.sin(time * 1.7 + seat) * 0.015;
      group.position.y = happy ? Math.abs(Math.sin(time * 7)) * 0.35 : 0;
    },
  };
}
