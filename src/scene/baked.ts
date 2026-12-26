import * as THREE from 'three';

/** 會動的人：表情位移、轉頭、呼吸 */
const ALIVE = `
attribute vec4 mood0, mood1, mood2, mood3, mood4, head;
uniform float moods[5];
uniform vec2 turn;
uniform vec3 neck;
uniform vec3 side;
uniform float breath;

vec3 swing(vec3 v, vec3 axis, float angle) {
  return mix(dot(axis, v) * axis, v, cos(angle)) + cross(axis, v) * sin(angle);
}
vec3 pose(vec3 v) {
  v = swing(v, side, turn.y * head.x);
  return swing(v, vec3(0.0, 1.0, 0.0), turn.x * head.x);
}`;

const vertexShader = `
attribute vec4 shine;
varying vec2 vPicture;
varying vec2 vShine;
varying vec3 vNormalWorld;
varying vec3 vWorld;
#ifdef CUTOUT
attribute vec3 glow;
varying vec3 vGlow;
#endif
#ifdef PERSON
${ALIVE}
#endif
void main() {
  vec3 place = position;
  vec3 facing = normal;
#ifdef PERSON
  place += mood0.xyz * moods[0] + mood1.xyz * moods[1] + mood2.xyz * moods[2];
  place += mood3.xyz * moods[3] + mood4.xyz * moods[4];
  place = pose(place - neck) + neck;
  facing = pose(facing);
  place.y += breath * smoothstep(-2.0, 3.0, place.y);
#endif
  vPicture = uv;
  vShine = shine.xy;
#ifdef CUTOUT
  vGlow = glow;
#endif
  vNormalWorld = normalize(mat3(modelMatrix) * facing);
  vec4 world = modelMatrix * vec4(place, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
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

/** 頭髮和葉子：貼圖只有髮束的形狀，光影在頂點上，再補吊燈照出來的光澤 */
const CUTOUT = `
  float width = max(fwidth(color.a), 0.0001);
  color.a = clamp((color.a - 0.38) / width + 0.5, 0.0, 1.0);
  if (color.a < 0.02) discard;
  vec3 lit = pow(vGlow, vec3(2.2));
  color.rgb *= lit * SPREAD;
  vec3 halfway = normalize(normalize(LAMP - vWorld) + toEye);
  float sheen = pow(saturate(dot(facing, halfway)), 26.0);
  color.rgb += sheen * SHEEN * (0.03 + lit) * texture2D(picture, vPicture).r;`;

/** 光影已經畫在貼圖上，這裡只補會隨視角變的反光 */
const fragmentShader = `
#include <common>
varying vec2 vPicture;
varying vec2 vShine;
varying vec3 vNormalWorld;
varying vec3 vWorld;
uniform sampler2D picture;
uniform sampler2D surroundings;
uniform sampler2D tile;
uniform sampler2D grain;
#ifdef CUTOUT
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
  vec3 bounce = mirrored(reflect(-toEye, facing));
  vec3 seen = textureLod(surroundings, equirectUv(normalize(bounce)), (1.0 - shine) * 5.0).rgb;
  float edge = 0.05 + 0.95 * pow(1.0 - saturate(dot(facing, toEye)), 5.0);
  color.rgb = mix(color.rgb, color.rgb * (0.5 + seen * 2.6), vShine.y);
  color.rgb += seen * edge * shine * 0.9;
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

/** SPREAD：貼圖平均亮度的倒數；SHEEN：光澤多強 */
const CUTOUTS = {
  hair: { CUTOUT: '', SPREAD: '2.4', SHEEN: '0.8' },
  leaf: { CUTOUT: '', SPREAD: '2.86', SHEEN: '0.5' },
} as const;

type Uniforms = Record<string, THREE.IUniform>;

export interface Look {
  readonly picture: THREE.Texture;
  readonly surroundings: THREE.Texture;
  readonly tile?: THREE.Texture;
  readonly grain?: THREE.Texture;
  readonly cutout?: 'hair' | 'leaf';
  readonly veil?: boolean;
  readonly person?: Uniforms;
}

/** 事先算好光影的表面。整間房子和人都用這一種材質 */
export function bakedMaterial(look: Look): THREE.ShaderMaterial {
  const { picture, surroundings, tile, grain, cutout, veil = false, person } = look;
  const defines: Record<string, string> = {};
  if (veil) defines['VEIL'] = '';
  if (tile) defines['FLOOR'] = '';
  if (grain) defines['GRAIN'] = '';
  if (cutout) Object.assign(defines, CUTOUTS[cutout]);
  if (person) defines['PERSON'] = '';
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: veil,
    // 髮絲邊緣交給抗鋸齒去融合，不必排順序
    alphaToCoverage: cutout !== undefined,
    depthWrite: true,
    uniforms: {
      picture: { value: picture },
      surroundings: { value: surroundings },
      tile: { value: tile ?? null },
      grain: { value: grain ?? null },
      ...person,
    },
  });
}
