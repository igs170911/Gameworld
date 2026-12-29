import * as THREE from 'three';
import { inside } from './pond';
import { here } from './terrain';

/** 飛出去的東西：從哪裡、多快、往下掉多快 */
export interface Flight {
  readonly from: THREE.Vector3;
  readonly speed: THREE.Vector3;
  readonly gravity: number;
}
/** 打到什麼、在哪裡、飛了幾秒 */
export interface Hit {
  readonly part: string;
  readonly point: THREE.Vector3;
  readonly after: number;
}
/** 從一點往另一點看，中間最先碰到什麼 */
export type Look = (from: THREE.Vector3, to: THREE.Vector3) => Omit<Hit, 'after'> | null;

/** 一小段一小段看有沒有打到；最多飛幾秒 */
const STEP = 0.07;
const LONGEST = 2.6;
/** 掉進埤塘 */
export const POND = 'pond';

/** 飛了 t 秒以後在哪 */
export function along({ from, speed, gravity }: Flight, t: number): THREE.Vector3 {
  const at = from.clone().addScaledVector(speed, t);
  at.y -= (gravity * t * t) / 2;
  return at;
}

/** 用這個速度丟，往哪個方向才會剛好打到；太遠丟不到就往最遠的角度丟 */
export function throwTo(
  from: THREE.Vector3,
  to: THREE.Vector3,
  pace: number,
  gravity: number,
): THREE.Vector3 {
  const flat = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
  const far = Math.max(0.01, flat.length());
  const high = to.y - from.y;
  const v2 = pace * pace;
  const left = v2 * v2 - gravity * (gravity * far * far + 2 * high * v2);
  const slope = left < 0 ? 1 : (v2 - Math.sqrt(left)) / (gravity * far);
  const level = pace / Math.hypot(1, slope);
  return flat.multiplyScalar(level / far).setY(level * slope);
}

/** 太遠丟不到的話，改成朝那個方向丟得到的地方，不會整個往天上丟 */
export function within(
  from: THREE.Vector3,
  to: THREE.Vector3,
  pace: number,
  gravity: number,
): THREE.Vector3 {
  const way = to.clone().sub(from);
  const most = (0.75 * pace * pace) / gravity;
  return way.length() <= most ? to : from.clone().add(way.setLength(most));
}

/** 這一小段有沒有穿過水面 */
function dip(a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 | null {
  const { pond, room } = here();
  if (!pond) return null;
  const level = room.floor + pond.water;
  if (a.y < level || b.y > level || a.y === b.y) return null;
  const at = a.clone().lerp(b, (a.y - level) / (a.y - b.y));
  return inside(pond, at) > 0 ? at : null;
}

/** 照著拋物線看過去，最先打到什麼；什麼都沒打到就是 null */
export function trace(flight: Flight, look: Look): Hit | null {
  let last = flight.from.clone();
  for (let t = STEP; t < LONGEST; t += STEP) {
    const next = along(flight, t);
    const sunk = dip(last, next);
    const solid = look(last, next);
    const reach = last.distanceTo(next);
    // 岸邊的地板是平的一片，塘裡以水面為準
    const seen = sunk && (!solid || solid.part === 'floor') ? { part: POND, point: sunk } : solid;
    if (seen) {
      const share = reach > 0 ? last.distanceTo(seen.point) / reach : 0;
      return { ...seen, after: t - STEP + share * STEP };
    }
    last = next;
  }
  return null;
}
