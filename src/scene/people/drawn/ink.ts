import * as THREE from 'three';
import type { Kind } from './toon';

/** 線的顏色：皮膚用咖啡色，衣服用深紫，頭髮接近黑 */
const COLORS: Readonly<Record<Kind, string>> = {
  face: '#8a4a3c',
  skin: '#8a4a3c',
  hair: '#1d1016',
  cloth: '#3a2c3a',
};
/** 線有幾點寬 */
const WIDTH = 1.25;
const pixel = { value: 0.001 };
const size = new THREE.Vector2();

/** 遠近看起來一樣粗；髮尾收成尖的，不要變成一小塊方方的 */
const GROW = `
float tip = 1.0;
#ifdef HAIRY
tip = uv.y > 2.0 ? 1.0 : smoothstep(1.0, 0.86, uv.y);
#endif
float away = -(modelViewMatrix * vec4(transformed, 1.0)).z;
transformed += normalize(objectNormal) * clamp(away * pixel / projectionMatrix[1][1], 0.004, 0.06) * tip;`;

function pen(kind: Kind): THREE.MeshBasicMaterial {
  const made = new THREE.MeshBasicMaterial({ color: COLORS[kind], side: THREE.BackSide });
  if (kind === 'hair') made.defines = { HAIRY: '', USE_UV: '' };
  made.onBeforeCompile = (shader): void => {
    shader.uniforms['pixel'] = pixel;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float pixel;')
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${GROW}`);
  };
  made.customProgramCacheKey = (): string => `ink-${kind}`;
  return made;
}

/** 描邊：同一個形狀再畫一次，往外長一點點，只看得到背面那一圈 */
export function outline(mesh: THREE.SkinnedMesh, kind: Kind): void {
  const line = new THREE.SkinnedMesh(mesh.geometry, pen(kind));
  line.bind(mesh.skeleton, mesh.bindMatrix);
  line.frustumCulled = false;
  line.onBeforeRender = (renderer): void => {
    pixel.value = (2 * WIDTH) / renderer.getSize(size).y;
  };
  mesh.add(line);
}
