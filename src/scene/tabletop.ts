import type * as THREE from 'three';
import type { Seat } from '../rules/types';

/** 桌上點到的是攤開的，還是別人不給看的 */
export type Peek = 'open' | 'secret';

/** 一款桌遊在 3D 畫面裡要會做的事。換一款遊戲就換一個，場景和人都不用動 */
export interface Tabletop {
  /** 擺在桌上的東西，桌面高度是 0 */
  readonly board: THREE.Object3D;
  /** 蓋在畫面最上層的，像自己的手牌 */
  readonly overlay: { readonly scene: THREE.Scene; readonly camera: THREE.Camera };
  /** 視線在 limit 以內先碰到什麼 */
  look: (ray: THREE.Raycaster, limit: number) => Peek | null;
  /** 哪些人離開位子了 */
  leave: (away: ReadonlySet<Seat>) => void;
  /** 掀桌 */
  scatter: () => void;
  resize: (width: number, height: number) => void;
  update: (dt: number) => void;
}
