import * as THREE from 'three';
import type { Home } from './home';

/** 掛在半空中、會擋住鏡頭的東西 */
const HANGING = ['lantern1', 'lantern2', 'lamp'] as const;

/** 客廳的燈籠和吊燈 */
export class Hanging {
  private readonly meshes: readonly THREE.Mesh[];

  constructor(home: Home) {
    this.meshes = HANGING.map((name) => home.thing(name));
  }

  /** 鏡頭跟你中間隔著它們，就先不畫 */
  clear(head: THREE.Vector3, eye: THREE.Vector3): void {
    const sight = new THREE.Line3(head, eye);
    const apart = head.distanceTo(eye) > 1;
    for (const { geometry, position, material } of this.meshes) {
      const near = sight.closestPointToPoint(position, true, new THREE.Vector3());
      const size = geometry.boundingSphere?.radius ?? 0;
      // 只是不畫，東西還在，照樣可以打到
      (material as THREE.Material).visible = !apart || near.distanceTo(position) > size * 0.7;
    }
  }
}
