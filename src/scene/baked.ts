import * as THREE from 'three';

const vertexShader = `
attribute vec4 shine;
varying vec2 vPicture;
varying vec2 vShine;
varying vec3 vNormalWorld;
varying vec3 vWorld;
#ifdef LEAF
attribute vec3 glow;
varying vec3 vGlow;
#endif
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vPicture = uv;
  vShine = shine.xy;
#ifdef LEAF
  vGlow = glow;
#endif
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  vec3 transformedNormal = normalMatrix * normal;
  #include <shadowmap_vertex>
}`;

/** 反光的光線會打到房間的哪面牆：這樣地板上的倒影位置才對 */
const ROOM = `
const vec3 LOW = vec3(-17.5, -7.2, -17.5);
const vec3 HIGH = vec3(17.5, 19.0, 22.0);
const vec3 SEEN_FROM = vec3(0.0, 7.5, 3.0);
const vec3 LAMP = vec3(0.0, 11.0, -0.2);
vec3 mirrored(vec3 ray) {
  vec3 far = max((LOW - vWorld) / ray, (HIGH - vWorld) / ray);
  return vWorld + ray * min(far.x, min(far.y, far.z)) - SEEN_FROM;
}`;

/** 葉子有鏤空：邊緣收乾淨，再補吊燈照出來的光澤 */
const CUTOUT = `
  float width = max(fwidth(color.a), 0.0001);
  color.a = clamp((color.a - 0.38) / width + 0.5, 0.0, 1.0);
  if (color.a < 0.02) discard;
#ifdef LEAF
  // 葉子重複用同一張圖，光影記在頂點上
  color.rgb *= pow(vGlow, vec3(2.2)) * SPREAD;
#endif
  vec3 halfway = normalize(normalize(LAMP - vWorld) + toEye);
  float sheen = pow(saturate(dot(facing, halfway)), 26.0);
  color.rgb += sheen * SHEEN * (0.02 + color.rgb);`;

/** 房間的光影是畫好的，人和飛來飛去的東西才需要即時的影子 */
const SHADE = `
  // 桌子擋住了燈，桌子底下本來就是暗的
  vec3 ray = vWorld - LAMP;
  vec2 through = LAMP.xz + ray.xz * (LAMP.y / max(LAMP.y - vWorld.y, 0.01));
  float open = vWorld.y > -0.1 ? 1.0 : smoothstep(5.3, 5.9, length(through));
  float lit = saturate(dot(facing, normalize(-ray)) * 2.5);
  float far = 1.0 - smoothstep(16.0, 30.0, length(ray)) * 0.55;
  color.rgb *= 1.0 - (1.0 - getShadowMask()) * DARK * open * lit * far;`;

/** 光影已經畫在貼圖上，這裡只補影子和會隨視角變的反光 */
const fragmentShader = `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec2 vPicture;
varying vec2 vShine;
varying vec3 vNormalWorld;
varying vec3 vWorld;
uniform sampler2D picture;
uniform sampler2D surroundings;
uniform sampler2D tile;
uniform sampler2D grain;
#ifdef LEAF
varying vec3 vGlow;
#endif
${ROOM}
void main() {
  vec4 color = texture2D(picture, vPicture);
  vec3 toEye = normalize(cameraPosition - vWorld);
  vec3 facing = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
  float shine = vShine.x;
#ifdef FLOOR
  vec3 stone = texture2D(tile, vec2(vWorld.x, -vWorld.z) / 12.0).rgb;
  color.rgb *= stone * 2.0;
  shine *= 0.55 + stone.g * 1.6;
#endif
#ifdef GRAIN
  vec3 side = abs(facing);
  vec2 wall = side.x > side.z ? vWorld.zy : side.y > 0.5 ? vWorld.xz : vWorld.xy;
  float near = 1.0 - smoothstep(6.0, 20.0, distance(cameraPosition, vWorld));
  color.rgb *= mix(1.0, texture2D(grain, wall / 5.0).r * 2.0, 0.35 + 0.4 * near);
#endif
#ifdef CUTOUT
  ${CUTOUT}
#elif defined(VEIL)
  color.a = min(1.0, color.a * 1.3);
  if (color.a < 0.08) discard;
#else
  color.a = 1.0;
#endif
  ${SHADE}
  vec3 bounce = mirrored(reflect(-toEye, facing));
  vec3 seen = textureLod(surroundings, equirectUv(normalize(bounce)), (1.0 - shine) * 5.0).rgb;
  float edge = 0.05 + 0.95 * pow(1.0 - saturate(dot(facing, toEye)), 5.0);
  color.rgb = mix(color.rgb, color.rgb * (0.5 + seen * 2.6), vShine.y);
  color.rgb += seen * edge * shine * 0.9;
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

/** 影子多黑 */
const DARK = '0.62';
/** SPREAD：貼圖平均亮度的倒數；SHEEN：光澤多強 */
const LEAF = { CUTOUT: '', LEAF: '', SPREAD: '2.86', SHEEN: '0.5' } as const;

export interface Look {
  readonly picture: THREE.Texture;
  readonly surroundings: THREE.Texture;
  readonly tile?: THREE.Texture;
  readonly grain?: THREE.Texture;
  readonly leaf?: boolean;
  readonly veil?: boolean;
}

/** 事先算好光影的表面。整間房子都用這一種材質 */
export function bakedMaterial(look: Look): THREE.ShaderMaterial {
  const { picture, surroundings, tile, grain, leaf = false, veil = false } = look;
  const defines: Record<string, string> = { DARK };
  if (veil) defines['VEIL'] = '';
  if (tile) defines['FLOOR'] = '';
  if (grain) defines['GRAIN'] = '';
  if (leaf) Object.assign(defines, LEAF);
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: veil,
    // 葉子邊緣交給抗鋸齒去融合，不必排順序
    alphaToCoverage: leaf,
    depthWrite: true,
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      picture: { value: picture },
      surroundings: { value: surroundings },
      tile: { value: tile ?? null },
      grain: { value: grain ?? null },
    },
  });
}
