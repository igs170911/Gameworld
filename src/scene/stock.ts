import type * as THREE from 'three';
import type { Who } from './cast';
import type { Fighter } from './fists';
import type { Folk } from './folk';
import type { Stuff } from './props/catalog';
import type { Spot } from './terrain';

/** 一個地方有哪些東西能拿、能丟、能踢。客廳和街上各有一份 */
export interface Stock {
  /** 飛出去、炸開、車子叫起來的時候通知 */
  onNoise: (what: 'whoosh' | 'bang' | 'alarm' | 'honk' | 'crash' | 'pass') => void;
  /** 手上的東西丟出去之前要點火 */
  readonly lit?: boolean;
  light?(): void;
  /** 沒人拿著、推得動的東西 */
  loose(): THREE.Mesh[];
  occupied(name: string): boolean;
  /** 打到搬不動的東西；回傳是什麼做的，沒打到就是 null */
  bump(me: Fighter, power: number): Stuff | null;
  /** 有人往你頭上丟東西 */
  hurl?(folk: Folk, head: THREE.Vector3): void;
  /** 東西掉進水裡：在哪、多大 */
  plunk?(at: Spot, size: number): void;
  /** 有人要坐下、站起來了，椅子先擺好 */
  reserve?(who: Who, sitting: boolean): void;
}
