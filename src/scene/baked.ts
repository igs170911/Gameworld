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
  vNormalWorld = normalize(mat3(modelMatrix) * facing);
  vec4 world = modelMatrix * vec4(place, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** 光影已經畫在貼圖上，這裡只補會隨視角變的反光 */
const fragmentShader = `
#include <common>
varying vec2 vPicture;
varying vec2 vShine;
varying vec3 vNormalWorld;
varying vec3 vWorld;
uniform sampler2D picture;
uniform sampler2D surroundings;
#ifdef FLOOR
uniform sampler2D tile;
#endif
void main() {
  vec4 color = texture2D(picture, vPicture);
#ifdef FLOOR
  color.rgb = texture2D(tile, vec2(vWorld.x, -vWorld.z) / 6.0).rgb * color.rgb;
#endif
#ifdef VEIL
  color.a = min(1.0, color.a * 1.3);
  if (color.a < 0.08) discard;
#else
  color.a = 1.0;
#endif
  vec3 toEye = normalize(cameraPosition - vWorld);
  vec3 facing = normalize(gl_FrontFacing ? vNormalWorld : -vNormalWorld);
  vec3 bounce = reflect(-toEye, facing);
  vec3 seen = textureLod(surroundings, equirectUv(bounce), (1.0 - vShine.x) * 5.0).rgb;
  float edge = 0.05 + 0.95 * pow(1.0 - saturate(dot(facing, toEye)), 5.0);
  color.rgb = mix(color.rgb, color.rgb * (0.5 + seen * 2.6), vShine.y);
  color.rgb += seen * edge * vShine.x * 0.9;
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

type Uniforms = Record<string, THREE.IUniform>;

interface Look {
  readonly picture: THREE.Texture;
  readonly surroundings: THREE.Texture;
  readonly tile?: THREE.Texture;
  readonly veil?: boolean;
  readonly person?: Uniforms;
}

/** 事先算好光影的表面。整間房子和人都用這一種材質 */
export function bakedMaterial(look: Look): THREE.ShaderMaterial {
  const { picture, surroundings, tile, veil = false, person } = look;
  const defines: Record<string, string> = {};
  if (veil) defines['VEIL'] = '';
  if (tile) defines['FLOOR'] = '';
  if (person) defines['PERSON'] = '';
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines,
    side: THREE.DoubleSide,
    toneMapped: false,
    transparent: veil,
    depthWrite: true,
    uniforms: {
      picture: { value: picture },
      surroundings: { value: surroundings },
      tile: { value: tile ?? null },
      ...person,
    },
  });
}
