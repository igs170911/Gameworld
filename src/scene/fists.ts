import * as THREE from 'three';
import type { Folk } from './folk';
import type { Spot } from './terrain';

/** 拳腳打得到多遠、多偏 */
const REACH = 4.6;
const WIDTH = 0.9;

export interface Fighter {
  readonly at: Spot;
  readonly heading: number;
}

/** 在你面前、手腳打得到的程度；打不到就是 Infinity，越小越正 */
function offTarget({ at, heading }: Fighter, spot: Spot, slack = 0): number {
  const [dx, dz] = [spot.x - at.x, spot.z - at.z];
  const distance = Math.hypot(dx, dz) - slack;
  const turn = Math.atan2(dx, dz) - heading;
  const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  if (distance > REACH || (off > WIDTH && distance > 1)) return Infinity;
  return Math.max(0, distance) + off * 2;
}

function best<T>(all: readonly T[], score: (item: T) => number): T | null {
  const ranked = all.map((item) => ({ item, off: score(item) })).filter(({ off }) => off < 1e6);
  ranked.sort((a, b) => a.off - b.off);
  return ranked[0]?.item ?? null;
}

/** 面前打得到的人 */
export function personAhead(me: Fighter, folk: readonly Folk[]): Folk | null {
  const awake = folk.filter(({ temper }) => temper.awake);
  return best(awake, ({ actor, temper }) => {
    return offTarget(me, actor.whereabouts, temper.seated ? 1.5 : 0);
  });
}

/** 面前打得到的東西；在桌上的、掛牆上的都算 */
export function thingAhead(me: Fighter, things: readonly THREE.Mesh[]): THREE.Mesh | null {
  return best(things, (mesh) => {
    const size = mesh.geometry.boundingSphere?.radius ?? 0;
    return offTarget(me, mesh.position, Math.min(2.5, size));
  });
}

/** 你面對的方向，稍微往上 */
export const forward = ({ heading }: Pick<Fighter, 'heading'>, lift = 0.35): THREE.Vector3 =>
  new THREE.Vector3(Math.sin(heading), lift, Math.cos(heading));
