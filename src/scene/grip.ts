import * as THREE from 'three';

/** 東西在手心的哪裡，從指根量 */
const GRIP = new THREE.Vector3(0.3, -0.1, 0.05);

/** 指根 → 手心握住的位置 */
export const gripOf = (hand: THREE.Object3D): THREE.Vector3 => hand.localToWorld(GRIP.clone());
