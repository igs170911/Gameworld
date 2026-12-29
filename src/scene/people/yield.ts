import type * as THREE from 'three';
import type { Slot } from './clothes';

/** 穿在裡面的那一段：從哪個關節量、多高開始讓、讓多深 */
interface Tuck {
  readonly joint: string;
  readonly from: number;
  readonly to: number;
  readonly depth: number;
}

const TUCKS: Readonly<Partial<Record<Slot, Tuck>>> = {
  // 褲頭在上衣裡面
  bottom: { joint: 'hips', from: -2.6, to: -1.4, depth: 0.3 },
  // 鞋口在褲管裡面
  shoes: { joint: 'footL', from: -0.3, to: 0.1, depth: 0.3 },
};

/** 比遠近的時候往後讓一點，畫的位置不變 */
const STEP_BACK = `
float give = depth * smoothstep(reach.x, reach.y, (joint * vec4(position, 1.0)).y);
gl_Position.z = (projectionMatrix[2][2] * (mvPosition.z - give) + projectionMatrix[3][2]) * gl_Position.w / (gl_Position.w + give);`;

/** 彎腰、蹲下時兩層布會擠在一起：裡面那層讓外面那層，褲子才不會從上衣穿出來 */
export function yieldTo(mesh: THREE.SkinnedMesh, slot: Slot): THREE.IUniform<number> {
  const depth = { value: 0 };
  const tuck = TUCKS[slot];
  const { bones, boneInverses } = mesh.skeleton;
  const joint = boneInverses[bones.findIndex(({ name }) => name === tuck?.joint)];
  const { material } = mesh;
  if (!tuck || !joint || Array.isArray(material)) return depth;
  depth.value = tuck.depth;
  const uniforms = { depth, joint: { value: joint }, reach: { value: [tuck.from, tuck.to] } };
  const before = material.onBeforeCompile.bind(material);
  material.defines = { ...material.defines, TUCKED: '' };
  material.userData['tuck'] = uniforms;
  material.onBeforeCompile = (shader, renderer): void => {
    before(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float depth;\nuniform mat4 joint;\nuniform vec2 reach;',
      )
      .replace('#include <project_vertex>', `#include <project_vertex>\n${STEP_BACK}`);
  };
  return depth;
}
