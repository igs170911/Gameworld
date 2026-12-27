import * as THREE from 'three';
import { TABLE_RADIUS } from './layout';

/** 房間的光影已經畫在貼圖上，這些燈只照人、紙牌和金幣 */
export function roomLights(): { lamp: THREE.Light; group: THREE.Group } {
  const lamp = new THREE.SpotLight('#ffd6a6', 29, 0, 1.15, 0.6, 1);
  // 真的燈衰減更快，但頭離燈很近會過曝，所以用比較緩的
  // 跟算光影時的吊燈同一個位置，影子方向才會一致
  lamp.position.set(0, 11, -0.2);
  lamp.target.position.set(0, 0, -0.2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 4;
  lamp.shadow.camera.near = 3;
  lamp.shadow.camera.far = 24;
  const group = new THREE.Group();
  group.add(lamp, lamp.target, new THREE.HemisphereLight('#ffe2bd', '#7a2c20', 1.1));
  group.add(shadowCatcher());
  return { lamp, group };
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
