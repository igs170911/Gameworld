import * as THREE from 'three';
import { MUSTARD, RED } from '../art/palette';
import { Sculpt } from './sculpt';
import { calendar, couplet, nightSky, terrazzo } from './textures';

export const FLOOR = -5.4;
export const ROOM = { halfWidth: 12.5, back: -11, front: 21, ceiling: 12.5 } as const;

const WALL = '#e9dcb9';
const WAINSCOT = '#7fae94';
const TRIM = '#4f7f68';
const WOOD = '#6e3b1e';

function picture(map: THREE.Texture, size: readonly [number, number], glow = false): THREE.Mesh {
  const material = glow
    ? new THREE.MeshBasicMaterial({ map })
    : new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
  mesh.receiveShadow = !glow;
  return mesh;
}

function floor(): THREE.Mesh {
  const map = terrazzo();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 6.4);
  const mesh = picture(map, [ROOM.halfWidth * 2, ROOM.front - ROOM.back]);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, FLOOR, (ROOM.front + ROOM.back) / 2);
  return mesh;
}

/** 三面牆：下半截是老房子常見的薄荷綠油漆 */
function walls(): THREE.Mesh {
  const s = new Sculpt();
  const height = ROOM.ceiling - FLOOR;
  const depth = ROOM.front - ROOM.back;
  const middle = (ROOM.front + ROOM.back) / 2;
  const width = ROOM.halfWidth * 2;
  s.box([width, height, 0.3], WALL, { at: [0, FLOOR + height / 2, ROOM.back] });
  s.box([width, 4.6, 0.36], WAINSCOT, { at: [0, FLOOR + 2.3, ROOM.back + 0.03] });
  s.box([width, 0.2, 0.5], TRIM, { at: [0, FLOOR + 4.65, ROOM.back + 0.05] });
  s.box([width, 0.5, 0.5], TRIM, { at: [0, FLOOR + 0.25, ROOM.back + 0.08] });
  for (const side of [-1, 1]) {
    const x = side * ROOM.halfWidth;
    s.box([0.3, height, depth], WALL, { at: [x, FLOOR + height / 2, middle] });
    s.box([0.36, 4.6, depth], WAINSCOT, { at: [x - side * 0.03, FLOOR + 2.3, middle] });
    s.box([0.5, 0.2, depth], TRIM, { at: [x - side * 0.05, FLOOR + 4.65, middle] });
  }
  const mesh = s.mesh();
  mesh.castShadow = false;
  return mesh;
}

/** 窗戶和鐵窗花，外面放煙火 */
function windowFrame(): THREE.Group {
  const group = new THREE.Group();
  group.add(picture(nightSky(), [5.2, 4.2], true));
  const s = new Sculpt();
  for (const x of [-2.7, 0, 2.7]) s.box([0.24, 4.6, 0.25], WOOD, { at: [x, 0, 0.12] });
  for (const y of [-2.2, 2.2]) s.box([5.7, 0.26, 0.3], WOOD, { at: [0, y, 0.12] });
  for (const x of [-1.95, -1.3, -0.65, 0.65, 1.3, 1.95]) {
    s.tube([0.03, 0.03, 4.2], '#d8d3c4', { at: [x, 0, 0.16] });
  }
  for (const x of [-1.3, 1.3]) {
    s.ring([0.62, 0.035, 7], '#d8d3c4', { at: [x, 0, 0.17] });
    s.ring([0.3, 0.035, 7], '#d8d3c4', { at: [x, 0, 0.17] });
  }
  group.add(s.mesh());
  group.position.set(0, 3.3, ROOM.back + 0.22);
  return group;
}

function hang(mesh: THREE.Object3D, x: number, y: number): THREE.Object3D {
  mesh.position.set(x, y, ROOM.back + 0.24);
  return mesh;
}

function papers(): THREE.Group {
  const group = new THREE.Group();
  group.add(hang(picture(couplet('歲歲平安'), [1.25, 5]), -4.4, 3.2));
  group.add(hang(picture(couplet('年年有餘'), [1.25, 5]), 4.4, 3.2));
  const luck = hang(picture(couplet('福'), [1.7, 1.7]), -7.4, 4);
  luck.rotation.z = Math.PI / 4;
  group.add(luck);
  group.add(hang(picture(calendar(), [1.7, 2.55]), 7.4, 3.5));
  return group;
}

/** 桌子上方的燈籠 */
function lanterns(): THREE.Mesh {
  const s = new Sculpt();
  for (const [x, z] of [
    [-6.6, -7.5],
    [6.6, -7.5],
  ] as const) {
    s.rod([x, 12.4, z], [x, 7.4, z], 0.03, WOOD);
    s.ball(0.95, RED, { at: [x, 6.6, z], stretch: [1, 0.82, 1] });
    s.tube([0.42, 0.42, 0.16], MUSTARD, { at: [x, 7.38, z] });
    s.tube([0.42, 0.42, 0.16], MUSTARD, { at: [x, 5.82, z] });
    s.rod([x, 5.7, z], [x, 4.9, z], 0.07, MUSTARD);
  }
  const mesh = s.mesh();
  mesh.castShadow = false;
  return mesh;
}

export function buildRoom(): THREE.Group {
  const group = new THREE.Group();
  group.add(floor(), walls(), windowFrame(), papers(), lanterns());
  return group;
}
