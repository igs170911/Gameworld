import * as THREE from 'three';
import { FLOOR } from '../ground';
import { DUSK_UNIFORMS } from '../dusk';
import type { Weather } from '../surface';
import { FINISH } from '../surface';
import type { Tree } from './grove';

/** 霧裡看不到了，就不畫 */
const FAR = 9000;

const vertexShader = `
attribute vec4 tree;
uniform float talls[KINDS];
uniform vec2 eye;
uniform float near;
varying vec2 vPicture;
varying vec3 vWorld;
varying float vShade;
void main() {
  int kind = int(tree.z + 0.5);
  float tall = talls[kind] * tree.w;
  vec2 toward = normalize(cameraPosition.xz - tree.xy);
  vec3 across = vec3(toward.y, 0.0, -toward.x);
  float flip = fract(tree.x * 0.137 + tree.y * 0.271) < 0.5 ? -1.0 : 1.0;
  vWorld = vec3(tree.x, FLOOR, tree.y) + across * position.x * tall * flip;
  vWorld.y += (position.y + 0.5) * tall;
  vPicture = vec2((tree.z + uv.x) / float(KINDS), uv.y);
  vShade = 0.86 + 0.28 * fract(tree.x * 0.313 + tree.y * 0.177);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  // 近的有整棵的樹，太遠的看不到
  float away = distance(eye, tree.xy);
  if (away < near || away > FAR) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const fragmentShader = `
uniform sampler2D picture;
uniform vec3 haze;
varying vec2 vPicture;
varying vec3 vWorld;
varying float vShade;
${DUSK_UNIFORMS}
void main() {
  vec4 color = texture2D(picture, vPicture);
  if (color.a < 0.4) discard;
  color.rgb *= vShade;
  color.rgb = mix(color.rgb, color.rgb * (GLOOM * 0.7 + lampsOn(vWorld, vec3(0.0, 0.7, 0.0))), dusk);
  color.a = 1.0;
  ${FINISH}
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

interface Forest {
  readonly trees: readonly Tree[];
  /** 每一種的圖有多高 */
  readonly talls: readonly number[];
  readonly picture: THREE.Texture | null;
  readonly weather: Weather;
  /** 你在哪 */
  readonly eye: { readonly value: THREE.Vector2 };
  readonly near: number;
}

/** 遠的樹：每棵一張朝著你的圖，全部一次畫完 */
export function distant({ trees, talls, picture, weather, eye, near }: Forest): THREE.Mesh {
  const plane = new THREE.PlaneGeometry();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  for (const name of ['position', 'uv']) geometry.setAttribute(name, plane.getAttribute(name));
  const data = Float32Array.from(trees.flatMap(({ x, z, kind, size }) => [x, z, kind, size]));
  geometry.setAttribute('tree', new THREE.InstancedBufferAttribute(data, 4));
  geometry.instanceCount = trees.length;
  const material = new THREE.ShaderMaterial({
    ...{ vertexShader, fragmentShader },
    defines: { KINDS: talls.length, FAR: FAR.toFixed(1), FLOOR: FLOOR.toFixed(1) },
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      ...weather,
      ...{ eye, near: { value: near }, talls: { value: talls }, picture: { value: picture } },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
