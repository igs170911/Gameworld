import * as THREE from 'three';
import { TABLE_RADIUS } from './layout';

/** 房間的光影已經畫在貼圖上，這些燈只照紙牌和金幣 */
export function addLights(scene: THREE.Scene): THREE.Light {
  const lamp = new THREE.SpotLight('#ffe3bd', 620, 60, 0.5, 0.5);
  // 跟算光影時的主燈同一個位置，影子方向才會一致
  lamp.position.set(3.8, 17.2, 2.5);
  lamp.target.position.set(0, 0, -1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 40;
  scene.add(lamp, lamp.target, new THREE.HemisphereLight('#ffeed6', '#8a3a28', 1.5));
  scene.add(shadowCatcher());
  return lamp;
}

/** 桌巾不受燈光影響，所以蓋一層透明的來接紙牌的影子 */
function shadowCatcher(): THREE.Mesh {
  const cloth = new THREE.Mesh(
    new THREE.CircleGeometry(TABLE_RADIUS, 64).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: '#1a0204', opacity: 0.62 }),
  );
  cloth.position.y = 0.012;
  cloth.receiveShadow = true;
  return cloth;
}
