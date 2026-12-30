import * as THREE from 'three';
import { DUSK_UNIFORMS } from './dusk';
import { SUN } from './daylight';
import type { Weather } from './surface';
import { FINISH } from './surface';

/** 跟算街景光影時一樣的太陽、天空、地面反光 */
const LIGHT = {
  sun: new THREE.Color().setRGB(1.48, 1.16, 0.81),
  sky: new THREE.Color().setRGB(0.7, 0.8, 0.95),
  ground: new THREE.Color().setRGB(0.4, 0.34, 0.26),
} as const;

const vertexShader = `
varying vec2 vPicture;
varying vec3 vFinish;
varying vec3 vFacing;
varying vec3 vWorld;
varying vec3 vBody;
void main() {
  vPicture = uv;
  vBody = position;
  vFinish = color.rgb;
  vFacing = mat3(modelMatrix) * normal;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** 放了很多年：烤漆曬到褪色、低的地方和邊邊生鏽、輪子旁邊都是泥 */
const WEATHERED = `
  float broad = noise(vBody * 0.55 + 7.0);
  float fine = noise(vBody * 2.3) * 0.6 + noise(vBody * 6.1) * 0.4;
  float low = 1.0 - smoothstep(1.0, 6.5, vBody.y);
  float grey = dot(color.rgb, vec3(0.3, 0.6, 0.1));
  color.rgb = mix(color.rgb, vec3(grey) * vec3(1.06, 1.02, 0.94) + 0.075, worn * (0.35 + 0.5 * broad));
  float rust = smoothstep(0.5, 0.6, fine * 0.72 + broad * 0.22 + low * 0.16) * worn;
  vec3 iron = mix(vec3(0.2, 0.068, 0.024), vec3(0.46, 0.19, 0.065), noise(vBody * 9.0));
  color.rgb = mix(color.rgb, iron, rust * 0.88);
  float mud = worn * smoothstep(0.35, 0.85, low * 0.9 + (fine - 0.5) * 0.7);
  color.rgb = mix(color.rgb, vec3(0.2, 0.165, 0.12), mud * 0.7);
  float dust = worn * smoothstep(0.35, 0.95, normalize(vFacing).y) * (0.25 + 0.35 * broad);
  color.rgb = mix(color.rgb, vec3(0.34, 0.31, 0.26), dust * 0.6);
  gloss *= 1.0 - worn * 0.8;`;

const fragmentShader = `
#include <common>
varying vec2 vPicture;
varying vec3 vFinish;
varying vec3 vFacing;
varying vec3 vWorld;
varying vec3 vBody;
uniform float worn;
uniform sampler2D picture;
uniform sampler2D sky;
uniform vec3 haze;
uniform vec3 tint;
uniform float shade;
uniform vec3 toSun;
uniform vec3 sunlight;
uniform vec3 skylight;
uniform vec3 bounce;
${DUSK_UNIFORMS}
float speck(vec3 cell) {
  return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float noise(vec3 at) {
  vec3 cell = floor(at);
  vec3 part = fract(at);
  part *= part * (3.0 - 2.0 * part);
  vec2 step = vec2(0.0, 1.0);
  vec4 near = vec4(speck(cell), speck(cell + step.yxx), speck(cell + step.xyx), speck(cell + step.yyx));
  vec4 far = vec4(speck(cell + step.xxy), speck(cell + step.yxy), speck(cell + step.xyy), speck(cell + step.yyy));
  vec4 deep = mix(near, far, part.z);
  vec2 high = mix(deep.xy, deep.zw, part.y);
  return mix(high.x, high.y, part.x);
}
void main() {
#ifdef PICTURE
  vec4 color = texture2D(picture, vPicture);
  float hidden = vFinish.r;
  float gloss = vFinish.g;
  // 貼圖的透明度存「這裡是不是烤漆」：只有烤漆換顏色，輪胎和燈不變
  color.rgb = mix(color.rgb, color.rgb * tint, clamp((1.0 - color.a) / 0.4, 0.0, 1.0));
  // 幾乎全透明的地方會自己發亮：木炭、燈泡、燈箱
  vec3 ember = color.rgb * smoothstep(0.55, 0.0, color.a) * mix(0.35, 1.5, dusk);
  color.a = 1.0;
#else
  vec3 ember = vec3(0.0);
  vec4 color = vec4(vFinish, 1.0);
  float hidden = 1.0;
  float gloss = 0.25;
#endif
  if (worn > 0.0) {
    ${WEATHERED}
  }
  vec3 facing = normalize(gl_FrontFacing ? vFacing : -vFacing);
  vec3 toEye = normalize(cameraPosition - vWorld);
  float lit = max(dot(facing, toSun), 0.0) * shade * smoothstep(0.1, 0.6, hidden);
  vec3 around = mix(bounce, skylight, facing.y * 0.5 + 0.5) * hidden;
  vec3 evening = GLOOM * (0.35 + 0.65 * (facing.y * 0.5 + 0.5)) * hidden + lampsOn(vWorld, facing);
  color.rgb *= mix(around + sunlight * lit, evening, dusk);
  vec3 mirror = reflect(-toEye, facing);
  vec2 up = vec2(atan(mirror.z, mirror.x) / 6.2832 + 0.5,
    1.0 - acos(clamp(abs(mirror.y), 0.0, 1.0)) / 1.5708 * 0.8);
  vec3 seen = mix(vec3(0.16, 0.15, 0.13), textureLod(sky, up, 3.0).rgb, smoothstep(-0.12, 0.1, mirror.y));
  float slant = 0.05 + 0.95 * pow(1.0 - max(dot(facing, toEye), 0.0), 5.0);
  // 淋濕了，更亮
  color.rgb += seen * slant * mix(gloss, 0.16, dusk) * hidden;
  color.rgb += lampsOn(vWorld, mirror) * pow(gloss, 0.5) * 0.12 * dusk;
  float glint = pow(max(dot(mirror, toSun), 0.0), mix(12.0, 260.0, gloss));
  color.rgb += sunlight * glint * gloss * gloss * shade * 1.6 * (1.0 - dusk);
  color.rgb += ember;
  ${FINISH}
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

export interface Coat {
  readonly tint?: string;
  /** 多舊：0 是新的，1 是放到生鏽 */
  readonly worn?: number;
}

/** 街上會動的東西：光跟街景同一套，換地方就換 shade */
export function paint(
  weather: Weather,
  picture: THREE.Texture | null = null,
  { tint = '#ffffff', worn = 0 }: Coat = {},
): THREE.ShaderMaterial {
  const { haze, sky, dusk, lamps, beamAt, beamTo } = weather;
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: picture ? { PICTURE: '' } : {},
    vertexColors: true,
    toneMapped: false,
    uniforms: {
      haze,
      sky,
      dusk,
      lamps,
      beamAt,
      beamTo,
      picture: { value: picture },
      tint: { value: new THREE.Color(tint) },
      worn: { value: worn },
      shade: { value: 1 },
      toSun: { value: SUN },
      sunlight: { value: LIGHT.sun },
      skylight: { value: LIGHT.sky },
      bounce: { value: LIGHT.ground },
    },
  });
}
