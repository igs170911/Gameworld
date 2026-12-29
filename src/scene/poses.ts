import type { Phase } from '../street/temper';
import type { Gesture, Posture } from './people/performer';

/** 每個階段擺什麼姿勢、做什麼動作 */
export interface Pose {
  readonly posture?: Posture;
  readonly gesture?: Gesture;
}
export const POSES: Partial<Record<Phase, Pose>> = {
  rising: { gesture: 'standUp' },
  chasing: { posture: 'guard' },
  throwing: { gesture: 'throw' },
  fleeing: { posture: 'stand' },
  reeling: { gesture: 'flinch' },
  blocking: { posture: 'block', gesture: 'parry' },
  dodging: { gesture: 'dodge' },
  staggering: { gesture: 'stagger' },
  choked: { posture: 'lying', gesture: 'choked' },
  down: { posture: 'down' },
  waking: { gesture: 'getUp' },
  leaving: { posture: 'stand' },
  sitting: { posture: 'table', gesture: 'sitDown' },
  seated: { posture: 'table' },
};
export const FISTS: readonly Gesture[] = ['punch', 'hook'];
