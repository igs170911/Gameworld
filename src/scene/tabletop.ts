import * as THREE from 'three';
import { TABLE_RADIUS } from './layout';

/** 桌上的東西大概的位置和大小 [x, y, z, 半徑, 高度比例]，只用來擋住後面的牌 */
const PROPS = [
  [-1.88, 0.35, -3.7, 0.56, 1],
  [1.9, 0.35, -3.6, 0.46, 0.95],
  [4.15, 0.12, -0.95, 0.2, 0.9],
  [-4.15, 0.12, -0.95, 0.2, 0.9],
  [3.4, 0.05, 2.1, 0.66, 0.3],
] as const;

/** 環景圖裡的桌子沒有深度，這裡補上看不見的桌面接影子，和看不見的茶壺橘子擋牌 */
export function buildTabletop(): THREE.Group {
  const group = new THREE.Group();
  const cloth = new THREE.Mesh(
    new THREE.CircleGeometry(TABLE_RADIUS, 64).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: '#1a0204', opacity: 0.62 }),
  );
  cloth.receiveShadow = true;
  group.add(cloth);
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const [x, y, z, radius, squash] of PROPS) {
    const prop = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), unseen);
    prop.position.set(x, y, z);
    prop.scale.y = squash;
    prop.renderOrder = -1;
    group.add(prop);
  }
  return group;
}
