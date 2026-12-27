import * as THREE from 'three';
import { DUSK_UNIFORMS, WET, WET_UNIFORMS, WINDOWS } from './dusk';

/** 整條街共用的：時間、遠處的顏色、光影圖、天空 */
export interface Weather {
  readonly time: { value: number };
  readonly haze: { readonly value: THREE.Color };
  readonly light: { readonly value: THREE.Texture };
  readonly sky: { readonly value: THREE.Texture };
  /** 0 是晴天，1 是下雨的傍晚 */
  readonly dusk: { value: number };
  readonly lamps: { readonly value: readonly THREE.Vector3[] };
  /** 車頭燈在哪、照哪個方向；沒有車就是 0 */
  readonly beamAt: { readonly value: THREE.Vector3 };
  readonly beamTo: { readonly value: THREE.Vector3 };
  /** 濕路面的倒影：圖、怎麼對上去、這台裝置有沒有畫 */
  readonly mirror: { value: THREE.Texture | null };
  readonly mirrorMatrix: { readonly value: THREE.Matrix4 };
  readonly mirrored: { value: number };
}

const vertexShader = `
attribute vec4 tint;
#ifndef LEAF
attribute vec2 uv1;
varying vec2 vLight;
#endif
varying vec2 vPicture;
varying vec3 vTint;
varying vec3 vWorld;
uniform float repeat;
uniform float time;
#ifdef GLASS
flat varying vec3 vRoom;
#endif
#ifdef SHADED
#include <common>
#include <shadowmap_pars_vertex>
#endif
void main() {
  vPicture = uv * repeat;
  // 存的是開根號的亮度，2.2 是最亮
  vTint = tint.rgb * tint.rgb * 2.2;
  vWorld = position;
#ifdef GLASS
  vRoom = position;
#endif
#ifdef LEAF
  float gust = sin(time * 1.1 + position.x * 0.021 + position.z * 0.017);
  float flutter = sin(time * 3.7 + position.x * 0.33 + position.y * 0.41 + position.z * 0.27);
  vWorld.xz += vec2(0.62, 0.35) * (gust * 0.9 + flutter * 0.28) * tint.a * 2.0;
#else
  vLight = uv1;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
#ifdef SHADED
  vec4 worldPosition = vec4(vWorld, 1.0);
  #include <shadowmap_vertex>
#endif
}`;

/** 同一張圖重複鋪會看得出格子：混一層放大的自己，遠看就有深有淺 */
const VARIED = `
  vec3 average = textureLod(picture, vPicture, 12.0).rgb;
  vec3 broad = texture2D(picture, vPicture * 0.137 + 0.31).rgb / max(average, 0.01);
  color.rgb *= mix(vec3(1.0), broad, 0.5);`;

const CUTOUT = `
  float width = max(fwidth(color.a), 0.0001);
  color.a = clamp((color.a - 0.42) / width + 0.5, 0.0, 1.0);
  if (color.a < 0.03) discard;`;

/** 玻璃越斜著看，映出來的天空越亮；只有暗的地方算玻璃，窗框不反光 */
const GLASS = `
  vec3 across = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 toEye = normalize(cameraPosition - vWorld);
  vec3 bounce = reflect(-toEye, across);
  vec2 up = vec2(atan(bounce.z, bounce.x) / 6.2832 + 0.5, 1.0 - acos(abs(bounce.y)) / 1.5708 * 0.8);
  float pane = 1.0 - smoothstep(0.05, 0.22, dot(color.rgb, vec3(0.333)));
  float slant = 0.1 + 0.9 * pow(1.0 - abs(dot(across, toEye)), 4.0);
  color.rgb += textureLod(sky, up, 3.0).rgb * slant * pane * mix(0.75, 0.12, dusk);
  ${WINDOWS}`;

/** 太亮的地方慢慢收，不要一片死白；遠的地方淡到天空裡 */
export const FINISH = `
  color.rgb = mix(color.rgb, 1.0 - exp(-color.rgb * 1.25), smoothstep(0.45, 1.1, color.rgb));
  float away = distance(cameraPosition, vWorld);
  color.rgb = mix(haze, color.rgb, exp(-pow(away / mix(4200.0, 1900.0, dusk), 1.5)));`;

const fragmentShader = `
#include <common>
#ifdef SHADED
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
#endif
varying vec2 vPicture;
varying vec3 vTint;
varying vec3 vWorld;
uniform sampler2D picture;
uniform sampler2D light;
uniform sampler2D sky;
uniform vec3 haze;
${DUSK_UNIFORMS}
#ifdef WET
${WET_UNIFORMS}
#endif
#ifdef GLASS
flat varying vec3 vRoom;
#endif
#ifndef LEAF
varying vec2 vLight;
#endif
void main() {
  vec4 color = vec4(1.0);
#ifdef PICTURE
  color = texture2D(picture, vPicture);
#endif
#ifdef VARIED
  ${VARIED}
#endif
#ifdef CUTOUT
  ${CUTOUT}
#endif
  color.rgb *= vTint;
  vec3 toward = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  toward *= sign(dot(toward, cameraPosition - vWorld));
#ifdef LEAF
  toward = normalize(toward + vec3(0.0, 1.0, 0.0));
  color.rgb = mix(color.rgb, color.rgb * (GLOOM * 0.7 + lampsOn(vWorld, toward)), dusk);
#else
  vec3 lit = texture2D(light, vLight).rgb;
  lit *= lit * 2.2;
#ifdef SHADED
  // 人和車的影子是現算的：蓋住太陽，剩下天空的光；本來就在陰影裡的不會更暗
  float mask = getShadowMask();
  vec3 gloomy = GLOOM * openSky(lit) + lampsOn(vWorld, toward) * mix(0.35, 1.0, mask);
  lit = mix(min(lit, SKYLIGHT), lit, mask);
#else
  vec3 gloomy = GLOOM * openSky(lit) + lampsOn(vWorld, toward);
#endif
  color.rgb *= mix(lit, gloomy, dusk);
#endif
#ifdef SIGN
  // 招牌裡面有燈；白底黑字的只是牌子
  vec3 board = texture2D(picture, vPicture).rgb;
  float vivid = max(board.r, max(board.g, board.b)) - min(board.r, min(board.g, board.b));
  color.rgb += board * vec3(1.0, 0.9, 0.78) * (0.3 + vivid) * (1.0 - abs(toward.y)) * dusk;
#endif
#ifdef WET
  ${WET}
#endif
#ifdef GLASS
  ${GLASS}
#endif
  ${FINISH}
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

/** 有鏤空的、兩面都看得到的、貼在別的東西上面的 */
const CUT = new Set(['leaf', 'sign']);
/** 地面：人和車的影子會落在上面 */
const GROUND = new Set(['asphalt', 'concrete', 'pavers', 'grass', 'weeds', 'mark']);
/** 影子裡只剩天空的光 */
const SKYLIGHT = 'vec3(0.42, 0.48, 0.58)';
/** 下雨會積水的 */
const PAVED = new Set(['asphalt', 'concrete', 'pavers', 'mark']);
const GLASSY = new Set(['fit', 'gate']);
const SINGLE = new Set([...CUT, 'fit', 'gate', 'plain', 'mark']);
/** 門窗都在同一張圖上 */
const SHARED: ReadonlyMap<string, string> = new Map([['gate', 'fit']]);

export const pictureOf = (name: string): string => SHARED.get(name) ?? name;

/** 這種材料在著色器裡要打開哪些功能 */
function traits(name: string, pictured: boolean): Readonly<Record<string, string>> {
  const wanted: readonly (readonly [string, boolean, string?])[] = [
    ['PICTURE', pictured],
    ['VARIED', pictured && !SINGLE.has(name)],
    ['LEAF', name === 'leaf'],
    ['CUTOUT', CUT.has(name)],
    ['GLASS', GLASSY.has(name)],
    ['SHADED', GROUND.has(name)],
    ['WET', PAVED.has(name)],
    ['SIGN', name === 'sign'],
    ['SKYLIGHT', GROUND.has(name), SKYLIGHT],
  ];
  return Object.fromEntries(
    wanted.filter(([, on]) => on).map(([key, , value = '']) => [key, value]),
  );
}

/** 光影事先算好的表面。沒有圖的就只有顏色 */
export function surface(
  { name, repeat }: { readonly name: string; readonly repeat: number },
  picture: THREE.Texture | null,
  weather: Weather,
): THREE.ShaderMaterial {
  const shaded = GROUND.has(name);
  const raised = name === 'mark' || name === 'sign';
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: traits(name, picture !== null),
    side: name === 'leaf' || name === 'plain' ? THREE.DoubleSide : THREE.FrontSide,
    toneMapped: false,
    lights: shaded,
    // 葉子邊緣交給抗鋸齒去融合，不必排順序
    alphaToCoverage: CUT.has(name),
    // 路面的標線貼著地，往前拉一點才不會閃
    polygonOffset: raised,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    uniforms: {
      ...(shaded ? THREE.UniformsUtils.clone(THREE.UniformsLib.lights) : {}),
      ...weather,
      picture: { value: picture },
      repeat: { value: repeat },
    },
  });
}
