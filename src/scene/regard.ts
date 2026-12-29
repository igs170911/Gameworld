import type * as THREE from 'three';
import type { Actor } from './cast';
import type { Presence } from './presence';

/** 多近才會注意到你 */
const NOTICE = 60;

/** 大家看著走動的你，坐著打牌時講話才看你；蹲在背後就沒發現 */
export function regard(
  actors: readonly Actor[],
  me: Presence,
  head: THREE.Vector3,
  walking: boolean,
): void {
  for (const actor of actors) {
    const sneaking = me.posture === 'crouch' && me.behind(actor);
    const { x, z } = actor.whereabouts;
    const near = Math.hypot(x - me.at.x, z - me.at.z) < NOTICE;
    const caring = walking ? near && !sneaking : actor.talking || actor.mood !== 'calm';
    actor.lookAt(caring ? head : null);
  }
}
