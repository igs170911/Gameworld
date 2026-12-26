import * as THREE from 'three';
import { GREEN, RED, WHITE } from '../art/palette';
import { TABLE_RADIUS, seatPoint } from './layout';
import { FLOOR } from './room';
import { Sculpt } from './sculpt';
import { tablecloth } from './textures';

const WOOD = '#7a4322';

function tableTop(): THREE.Mesh {
  const cloth = new THREE.MeshStandardMaterial({ map: tablecloth(), roughness: 0.92 });
  const edge = new THREE.MeshStandardMaterial({ color: '#8e1719', roughness: 0.92 });
  const geometry = new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS + 0.12, 0.7, 72);
  const mesh = new THREE.Mesh(geometry, [edge, cloth, edge]);
  mesh.position.y = -0.35;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function tableLegs(): THREE.Mesh {
  const s = new Sculpt();
  s.tube([TABLE_RADIUS - 0.2, TABLE_RADIUS - 0.4, 0.3], WOOD, { at: [0, -0.8, 0] });
  s.lathe(
    [
      [0.7, 0],
      [0.5, -0.8],
      [0.85, -1.7],
      [0.5, -2.8],
      [1.5, FLOOR + 1.1],
      [1.9, FLOOR + 1],
    ],
    WOOD,
    { at: [0, -0.9, 0] },
  );
  return s.mesh();
}

/** 塑膠紅椅凳 */
function stools(): THREE.Mesh {
  const s = new Sculpt();
  for (const seat of [1, 2, 3]) {
    const [x, z] = seatPoint(seat, 6.3);
    s.box([1.7, 0.22, 1.7], RED, { at: [x, -2.5, z] });
    for (const [dx, dz] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ] as const) {
      s.rod([x + dx * 0.65, -2.6, z + dz * 0.65], [x + dx * 0.85, FLOOR, z + dz * 0.85], 0.12, RED);
    }
  }
  return s.mesh();
}

function teaSet(): THREE.Mesh {
  const s = new Sculpt();
  const pot = '#8a3f24';
  s.lathe(
    [
      [0, 0],
      [0.34, 0.02],
      [0.5, 0.28],
      [0.42, 0.52],
      [0.24, 0.6],
      [0, 0.62],
    ],
    pot,
    { at: [1.9, 0.02, -3.6] },
  );
  s.ball(0.08, pot, { at: [1.9, 0.7, -3.6] });
  s.rod([2.3, 0.25, -3.5], [2.55, 0.5, -3.43], 0.07, pot);
  s.ring([0.2, 0.05, 7], pot, { at: [1.41, 0.32, -3.65] });
  for (const [x, z] of [
    [4.15, -0.95],
    [-4.15, -0.95],
  ] as const) {
    s.tube([0.19, 0.13, 0.24], WHITE, { at: [x, 0.13, z] });
    s.tube([0.15, 0.15, 0.02], '#a5682a', { at: [x, 0.25, z] });
  }
  return s.mesh('glossy');
}

/** 糖果盤裝瓜子 */
function seeds(): THREE.Mesh {
  const s = new Sculpt();
  const [cx, cz] = [3.4, 2.1];
  s.lathe(
    [
      [0, 0],
      [0.5, 0],
      [0.66, 0.16],
      [0.62, 0.17],
      [0.48, 0.05],
      [0, 0.05],
    ],
    GREEN,
    { at: [cx, 0.01, cz] },
  );
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / 70) * 0.48;
    const at = [cx + Math.cos(a) * r, 0.2 - r * 0.2, cz + Math.sin(a) * r] as const;
    s.ball(0.055, i % 4 ? '#2c2320' : '#d9c9a3', {
      at,
      turn: [0, a, 0],
      stretch: [1.5, 0.45, 0.8],
    });
  }
  return s.mesh('glossy');
}

export function buildTable(): THREE.Group {
  const group = new THREE.Group();
  group.add(tableTop(), tableLegs(), stools(), teaSet(), seeds());
  return group;
}
