import type * as THREE from 'three';
import { pores } from './pores';

/** 耳朵薄，光會透過來所以比較紅；嘴唇和鼻頭比較亮；毛孔靠近才看得到 */
const FACE = `
vec2 spot = vec2(abs(vMapUv.x - 0.5), vMapUv.y);
float ear = smoothstep(0.31, 0.335, spot.x) * smoothstep(0.40, 0.385, spot.x);
ear *= smoothstep(0.23, 0.29, spot.y) * smoothstep(0.58, 0.52, spot.y);
float bare = smoothstep(0.03, 0.12, dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)));
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06, 0.84, 0.78), ear * bare);
float flush = diffuseColor.r / (diffuseColor.g + 0.01);
float lip = smoothstep(2.0, 2.9, flush) * smoothstep(0.12, 0.08, spot.x);
lip *= smoothstep(0.40, 0.43, spot.y) * smoothstep(0.56, 0.53, spot.y);
float oily = exp(-spot.x * spot.x * 90.0) * smoothstep(0.62, 0.5, spot.y);
vec3 pore = texture2D(pores, vMapUv * 26.0).rgb;
bare *= 1.0 - lip;
diffuseColor.rgb *= mix(1.0, 0.82 + 0.2 * pore.b, bare);`;

const SHINE = `
roughnessFactor = mix(roughnessFactor - oily * 0.1 + (1.0 - pore.b) * 0.5, 0.34, lip);`;

const BUMPS = `
normal = normalize(normal + tbn * vec3((pore.rg - 0.5) * 0.55 * bare, 0.0));`;

/** 上眼皮的影子、眼角比較暗，眼珠才不會像貼上去的 */
const SOCKET = `
vec2 gaze = vMapUv - 0.5;
lid = smoothstep(0.02, -0.24, gaze.y);
float corner = smoothstep(0.2, 0.46, abs(gaze.x));
diffuseColor.rgb *= (1.0 - 0.62 * lid) * mix(vec3(1.0), vec3(0.62, 0.45, 0.40), corner);`;

type Shader = THREE.WebGLProgramParametersWithUniforms;

/** 在原本的效果上再加一層 */
function also(material: THREE.MeshStandardMaterial, change: (shader: Shader) => void): void {
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer): void => {
    before(shader, renderer);
    change(shader);
  };
}

/** 臉的皮膚：毛孔、嘴唇、耳朵 */
export function blush(material: THREE.MeshStandardMaterial): void {
  also(material, (shader) => {
    shader.uniforms['pores'] = { value: pores() };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D pores;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FACE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${SHINE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMPS}`);
  });
}

/** 眼珠陷在眼窩裡 */
export function sink(material: THREE.MeshStandardMaterial): void {
  also(material, (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nfloat lid;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${SOCKET}`)
      .replace(
        '#include <lights_fragment_maps>',
        '#include <lights_fragment_maps>\nradiance *= 0.45 * (1.0 - 0.9 * lid);',
      );
  });
}
