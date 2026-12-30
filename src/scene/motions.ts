import type * as THREE from 'three';
import type { PlainThing } from './things';

/** progress 從 0 到 1；每格都從原位重新算 */
export type Motion = (progress: number, mesh: THREE.Mesh) => void;

export const swell = (t: number): number => Math.sin(Math.min(1, t) * Math.PI);
const shake: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 0.25;
  mesh.rotation.y += Math.sin(t * 26) * 0.12 * (1 - t);
};
const swing: Motion = (t, mesh) => {
  const angle = Math.sin(t * 22) * 0.22 * (1 - t);
  mesh.rotation.z += angle;
  mesh.position.x += Math.sin(angle) * 3;
};
const pour: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 1.4;
  mesh.position.x += swell(t) * 1.2;
  mesh.rotation.z -= swell(t) * 0.7;
};
const hop: Motion = (t, mesh) => {
  mesh.position.y += swell(t) * 1.2;
  mesh.rotation.y += t * Math.PI * 2;
};
const lift: Motion = (t, mesh) => {
  mesh.rotation.x -= swell(t) * 0.9;
  mesh.position.y += swell(t) * 0.8;
  mesh.position.z += swell(t) * 0.9;
};
const flip: Motion = (t, mesh) => {
  mesh.rotation.z += t * t * (3 - 2 * t) * Math.PI * 2;
};
const rattle: Motion = (t, mesh) => {
  mesh.position.x += Math.sin(t * 60) * 0.05 * (1 - t);
};

const sway: Motion = (t, mesh) => {
  // 吊燈掛在天花板上，以電線頂端為圓心晃
  const angle = Math.sin(t * 14) * 0.07 * (1 - t);
  mesh.rotation.z += angle;
  mesh.position.x += Math.sin(angle) * 5;
};
const rustle: Motion = (t, mesh) => {
  mesh.rotation.z += Math.sin(t * 30) * 0.03 * (1 - t);
};
const plump: Motion = (t, mesh) => {
  mesh.scale.y *= 1 - swell(t) * 0.25;
};
const billow: Motion = (t, mesh) => {
  mesh.scale.z *= 1 + swell(t) * 1.6;
};
const still: Motion = () => undefined;

export type Movable = Exclude<
  PlainThing,
  'orange' | 'window' | 'seat' | 'scooter' | 'bicycle' | 'car' | 'stall'
>;
export const MOTIONS: Record<Movable, { readonly seconds: number; readonly motion: Motion }> = {
  pot: { seconds: 1.8, motion: pour },
  seeds: { seconds: 0.5, motion: shake },
  packet: { seconds: 1.1, motion: hop },
  calendar: { seconds: 0.9, motion: lift },
  couplet: { seconds: 0.6, motion: rattle },
  fu: { seconds: 1.2, motion: flip },
  lantern: { seconds: 3, motion: swing },
  cabinet: { seconds: 0.6, motion: rattle },
  sofa: { seconds: 0.4, motion: rattle },
  lamp: { seconds: 4, motion: sway },
  altar: { seconds: 0.1, motion: still },
  clock: { seconds: 0.8, motion: rattle },
  frames: { seconds: 0.1, motion: still },
  plant: { seconds: 0.9, motion: rustle },
  flask: { seconds: 0.9, motion: shake },
  books: { seconds: 0.5, motion: rattle },
  pillow: { seconds: 0.6, motion: plump },
  curtain: { seconds: 1.6, motion: billow },
};
