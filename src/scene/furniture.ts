import * as THREE from 'three';
import { MUSTARD, WHITE } from '../art/palette';
import { FLOOR, ROOM } from './room';
import { Sculpt } from './sculpt';
import { paint } from './textures';

const WOOD = '#6b3418';
const DARK = '#4b2210';
const FAN_GREEN = '#5aa58a';

/** 會動、會點的家具 */
export interface Gadget {
  readonly group: THREE.Group;
  readonly update: (time: number) => void;
  readonly poke: () => void;
}

export function buildBench(): THREE.Mesh {
  const s = new Sculpt();
  const [x, z] = [-ROOM.halfWidth + 1.6, -3];
  s.box([2.2, 0.3, 7], WOOD, { at: [x, FLOOR + 1.9, z] });
  s.box([0.25, 2.4, 7], WOOD, { at: [x - 1, FLOOR + 3.3, z] });
  for (let i = 0; i < 6; i++) {
    s.box([0.32, 1.5, 0.28], DARK, { at: [x - 0.95, FLOOR + 3.2, z - 2.75 + i * 1.1] });
  }
  for (const dz of [-3.3, 3.3]) {
    s.box([2.2, 0.2, 0.35], DARK, { at: [x, FLOOR + 3, z + dz] });
    s.box([0.3, 3, 0.3], DARK, { at: [x + 0.95, FLOOR + 1.5, z + dz] });
    s.box([0.3, 1.9, 0.3], DARK, { at: [x - 0.95, FLOOR + 0.95, z + dz] });
  }
  s.box([1.5, 0.5, 1.5], '#c8443a', { at: [x, FLOOR + 2.3, z - 2.1], turn: [0, 0.2, 0.1] });
  return s.mesh();
}

const CHANNELS = ['#5f93ad', '#c8443a', '#e5a52c', '#7fae7c'] as const;

function drawChannel(g: CanvasRenderingContext2D, channel: number): void {
  g.fillStyle = CHANNELS[channel % CHANNELS.length] ?? WHITE;
  g.fillRect(0, 0, 256, 192);
  g.fillStyle = WHITE;
  g.font = '900 64px "Chiron GoRound TC","PingFang TC","Noto Sans TC",sans-serif';
  g.textAlign = 'center';
  const lines =
    [
      ['恭賀', '新禧'],
      ['特別', '節目'],
      ['大家', '樂樂'],
      ['新聞', '快報'],
    ][channel % 4] ?? [];
  lines.forEach((text, i) => {
    g.fillText(text, 128, 84 + i * 70);
  });
  g.fillStyle = 'rgb(0 0 0 / 14%)';
  for (let y = 0; y < 192; y += 6) g.fillRect(0, y, 256, 3);
}

/** 老電視：點一下轉台 */
export function buildTelevision(): Gadget {
  const group = new THREE.Group();
  const s = new Sculpt();
  s.box([5, 2.2, 2], WOOD, { at: [0, 1.1, 0] });
  for (const x of [-1.25, 1.25]) {
    s.box([2.2, 1.6, 0.12], DARK, { at: [x, 1.1, 1] });
    s.ball(0.1, MUSTARD, { at: [x * 0.3, 1.1, 1.1] });
  }
  s.box([3.9, 2.9, 1.8], '#7b4a2a', { at: [0, 3.65, 0] });
  s.box([2.95, 2.35, 0.14], '#2b2622', { at: [-0.32, 3.65, 0.9] });
  for (const y of [4.45, 3.9]) {
    s.tube([0.2, 0.2, 0.16], '#cfc8b4', { at: [1.52, y, 0.95], turn: [Math.PI / 2, 0, 0] });
  }
  for (let i = 0; i < 5; i++) s.box([0.5, 0.06, 0.06], DARK, { at: [1.52, 3.3 - i * 0.15, 0.92] });
  s.rod([0.1, 5.1, 0], [1.3, 6.5, 0], 0.03, '#bbb6a8');
  s.rod([-0.1, 5.1, 0], [-1.3, 6.5, 0], 0.03, '#bbb6a8');
  const map = paint(256, 192, (g) => {
    drawChannel(g, 0);
  });
  const screenMaterial = new THREE.MeshBasicMaterial({ map });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2), screenMaterial);
  screen.position.set(-0.32, 3.65, 0.985);
  group.add(s.mesh(), screen);
  group.position.set(8.8, FLOOR, ROOM.back + 1.5);
  group.rotation.y = -0.35;
  let channel = 0;
  return {
    group,
    update: (time) => {
      screenMaterial.color.setScalar(0.86 + Math.sin(time * 23) * 0.05 + Math.sin(time * 7) * 0.05);
    },
    poke: () => {
      channel++;
      const canvas = map.image;
      const g = canvas.getContext('2d');
      if (g) drawChannel(g, channel);
      map.needsUpdate = true;
    },
  };
}

function fanBlades(): THREE.Group {
  const s = new Sculpt();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const at = [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0] as const;
    s.ball(0.55, '#8fd0b6', { at, turn: [0.35, 0, a], stretch: [1, 0.62, 0.06] });
  }
  s.ball(0.2, WHITE, { at: [0, 0, 0.08] });
  const spinner = new THREE.Group();
  spinner.add(s.mesh('glossy'));
  return spinner;
}

/** 綠色老電扇：會擺頭，點一下開關 */
export function buildFan(): Gadget {
  const group = new THREE.Group();
  const stand = new Sculpt();
  stand.tube([0.95, 1.1, 0.3], FAN_GREEN, { at: [0, 0.15, 0] });
  stand.tube([0.13, 0.16, 4.2], '#d5d0c0', { at: [0, 2.2, 0] });
  const head = new THREE.Group();
  head.position.y = 4.6;
  const cage = new Sculpt();
  cage.tube([0.42, 0.5, 0.9], FAN_GREEN, { at: [0, 0, -0.65], turn: [Math.PI / 2, 0, 0] });
  for (const z of [-0.18, 0.28]) cage.ring([1.28, 0.05, 7], '#d5d0c0', { at: [0, 0, z] });
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    cage.rod([x * 0.2, y * 0.2, 0.42], [x * 1.27, y * 1.27, 0.28], 0.015, '#d5d0c0');
  }
  const blades = fanBlades();
  head.add(cage.mesh('glossy'), blades);
  group.add(stand.mesh('glossy'), head);
  group.position.set(-8.6, FLOOR, -8.3);
  let running = true;
  let speed = 1;
  return {
    group,
    update: (time) => {
      speed += ((running ? 1 : 0) - speed) * 0.03;
      blades.rotation.z -= speed * 0.38;
      if (running) head.rotation.y = 0.5 + Math.sin(time * 0.5) * 0.6;
    },
    poke: () => {
      running = !running;
    },
  };
}
