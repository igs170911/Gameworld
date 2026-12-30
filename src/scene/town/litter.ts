import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Litter } from '../props/catalog';

type Color = readonly [number, number, number];
const ORANGE: Color = [0.8, 0.16, 0.03];
const WHITE: Color = [0.72, 0.72, 0.7];
const RED: Color = [0.62, 0.03, 0.03];
const RUBBER: Color = [0.035, 0.035, 0.04];
const GLASS: Color = [0.07, 0.17, 0.06];
const LABEL: Color = [0.62, 0.58, 0.42];
const BLUE: Color = [0.03, 0.14, 0.42];
const CARD: Color = [0.42, 0.28, 0.15];
const TAPE: Color = [0.55, 0.42, 0.24];

export function dye(geometry: THREE.BufferGeometry, [r, g, b]: Color): THREE.BufferGeometry {
  const count = geometry.getAttribute('position').count;
  const colors = Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3] ?? 0);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

type Size = readonly [number, number, number];
const box = (size: Size, at: Size, color: Color): THREE.BufferGeometry =>
  dye(new THREE.BoxGeometry(...size).translate(...at), color);

/** 從下往上一圈一圈的：[半徑, 高度]，每一段一個顏色 */
function rings(profile: readonly (readonly [number, number, Color])[]): THREE.BufferGeometry[] {
  return profile.slice(1).map(([radius, high, color], i) => {
    const [below = 0, low = 0] = profile[i] ?? [];
    const band = new THREE.CylinderGeometry(radius, below, high - low, 14, 1, true);
    return dye(band.translate(0, (high + low) / 2, 0), color);
  });
}

function cone(): THREE.BufferGeometry[] {
  const body = rings([
    [1.45, 0.25, ORANGE],
    [1.12, 2.4, ORANGE],
    [0.88, 3.7, WHITE],
    [0.68, 4.8, ORANGE],
    [0.5, 5.8, WHITE],
    [0.28, 7, ORANGE],
    [0.02, 7.02, ORANGE],
  ]);
  return [box([3.6, 0.3, 3.6], [0, 0.15, 0], RUBBER), ...body];
}

/** 辦桌坐的紅色塑膠椅 */
function stool(): THREE.BufferGeometry[] {
  const legs = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => {
      const leg = new THREE.CylinderGeometry(0.22, 0.16, 4.2, 6);
      leg.rotateX(z * -0.1).rotateZ(x * 0.1);
      return dye(leg.translate(x * 1.15, 2.1, z * 1.15), RED);
    }),
  );
  const rails = [-1, 1].flatMap((side) => [
    box([2.5, 0.3, 0.12], [0, 1.7, side * 1.2], RED),
    box([0.12, 0.3, 2.5], [side * 1.2, 1.7, 0], RED),
  ]);
  return [box([2.9, 0.28, 2.9], [0, 4.3, 0], RED), ...legs, ...rails];
}

function bottle(): THREE.BufferGeometry[] {
  return rings([
    [0, 0, GLASS],
    [0.33, 0.02, GLASS],
    [0.35, 0.6, GLASS],
    [0.355, 1.4, LABEL],
    [0.34, 1.7, GLASS],
    [0.14, 2.3, GLASS],
    [0.13, 2.75, GLASS],
    [0.16, 2.78, WHITE],
    [0.15, 2.92, WHITE],
    [0, 2.93, WHITE],
  ]);
}

/** 裝飲料的藍色塑膠籃，側面有握把的洞 */
function crate(): THREE.BufferGeometry[] {
  const [long, wide, high] = [4.4, 3.2, 2.8];
  const walls = [-1, 1].flatMap((side) => [
    box([long, high * 0.5, 0.16], [0, high * 0.25, (side * wide) / 2], BLUE),
    box([long, high * 0.2, 0.2], [0, high * 0.9, (side * wide) / 2], BLUE),
    box([0.16, high * 0.5, wide], [(side * long) / 2, high * 0.25, 0], BLUE),
    box([0.2, high * 0.2, wide], [(side * long) / 2, high * 0.9, 0], BLUE),
  ]);
  const posts = [-1, -0.33, 0.33, 1].flatMap((x) =>
    [-1, 1].map((z) => box([0.3, high, 0.22], [(x * long) / 2.05, high / 2, (z * wide) / 2], BLUE)),
  );
  return [box([long, 0.16, wide], [0, 0.1, 0], BLUE), ...walls, ...posts];
}

function tyre(): THREE.BufferGeometry[] {
  const ring = new THREE.TorusGeometry(2.3, 0.82, 10, 22).rotateX(Math.PI / 2);
  return [dye(ring.scale(1, 1.15, 1).translate(0, 0.94, 0), RUBBER)];
}

function carton(): THREE.BufferGeometry[] {
  return [
    box([4, 2.8, 3], [0, 1.4, 0], CARD),
    box([4.02, 0.04, 0.5], [0, 2.81, 0], TAPE),
    box([0.04, 0.9, 0.5], [2.01, 2.35, 0], TAPE),
    box([0.04, 0.9, 0.5], [-2.01, 2.35, 0], TAPE),
  ];
}

const SHAPES: Record<Litter, () => THREE.BufferGeometry[]> = {
  cone,
  stool,
  bottle,
  crate,
  tyre,
  carton,
};

/** 做一樣路邊的東西；中心在原點，回傳中心離地多高 */
export function shapeOf(kind: Litter): { geometry: THREE.BufferGeometry; high: number } {
  const parts = SHAPES[kind]().map((part) => {
    part.deleteAttribute('uv');
    return part.index ? part.toNonIndexed() : part;
  });
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox ?? new THREE.Box3();
  const high = (min.y + max.y) / 2;
  geometry.translate(0, -high, 0);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, high };
}
