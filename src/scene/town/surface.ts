import * as THREE from 'three';

/** 整條街共用的：時間、遠處的顏色、光影圖、天空 */
export interface Weather {
  readonly time: { value: number };
  readonly haze: { readonly value: THREE.Color };
  readonly light: { readonly value: THREE.Texture };
  readonly sky: { readonly value: THREE.Texture };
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
void main() {
  vPicture = uv * repeat;
  // 存的是開根號的亮度，2.2 是最亮
  vTint = tint.rgb * tint.rgb * 2.2;
  vWorld = position;
#ifdef LEAF
  float gust = sin(time * 1.1 + position.x * 0.021 + position.z * 0.017);
  float flutter = sin(time * 3.7 + position.x * 0.33 + position.y * 0.41 + position.z * 0.27);
  vWorld.xz += vec2(0.62, 0.35) * (gust * 0.9 + flutter * 0.28) * tint.a * 2.0;
#else
  vLight = uv1;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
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
  color.rgb += textureLod(sky, up, 3.0).rgb * slant * pane * 0.75;`;

const fragmentShader = `
#include <common>
varying vec2 vPicture;
varying vec3 vTint;
varying vec3 vWorld;
uniform sampler2D picture;
uniform sampler2D light;
uniform sampler2D sky;
uniform vec3 haze;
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
#ifndef LEAF
  vec3 lit = texture2D(light, vLight).rgb;
  color.rgb *= lit * lit * 2.2;
#endif
#ifdef GLASS
  ${GLASS}
#endif
  // 太亮的地方慢慢收，不要一片死白
  color.rgb = mix(color.rgb, 1.0 - exp(-color.rgb * 1.25), smoothstep(0.45, 1.1, color.rgb));
  float away = distance(cameraPosition, vWorld);
  color.rgb = mix(haze, color.rgb, exp(-pow(away / 4200.0, 1.5)));
  gl_FragColor = color;
  #include <colorspace_fragment>
}`;

/** 有鏤空的、兩面都看得到的、貼在別的東西上面的 */
const CUT = new Set(['leaf', 'sign']);
const GLASSY = new Set(['fit', 'gate']);
const SINGLE = new Set([...CUT, 'fit', 'gate', 'plain', 'mark']);
/** 門窗都在同一張圖上 */
const SHARED: ReadonlyMap<string, string> = new Map([['gate', 'fit']]);

export const pictureOf = (name: string): string => SHARED.get(name) ?? name;

/** 光影事先算好的表面。沒有圖的就只有顏色 */
export function surface(
  { name, repeat }: { readonly name: string; readonly repeat: number },
  picture: THREE.Texture | null,
  weather: Weather,
): THREE.ShaderMaterial {
  const defines: Record<string, string> = {};
  if (picture) defines['PICTURE'] = '';
  if (picture && !SINGLE.has(name)) defines['VARIED'] = '';
  if (name === 'leaf') defines['LEAF'] = '';
  if (CUT.has(name)) defines['CUTOUT'] = '';
  if (GLASSY.has(name)) defines['GLASS'] = '';
  const raised = name === 'mark' || name === 'sign';
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines,
    side: name === 'leaf' || name === 'plain' ? THREE.DoubleSide : THREE.FrontSide,
    toneMapped: false,
    // 葉子邊緣交給抗鋸齒去融合，不必排順序
    alphaToCoverage: CUT.has(name),
    // 路面的標線貼著地，往前拉一點才不會閃
    polygonOffset: raised,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    uniforms: { ...weather, picture: { value: picture }, repeat: { value: repeat } },
  });
}
