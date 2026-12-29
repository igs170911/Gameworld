import * as THREE from 'three';
import { dimmable } from '../flesh';
import { FEATURES, MOODS } from './features';

/** 畫出來的四種東西，陰影的顏色都不一樣 */
export type Kind = 'face' | 'hair' | 'skin' | 'cloth';

/** 暗的那一塊乘上什麼顏色、明暗交界多寬 */
const SHADE: Readonly<Record<Kind, { readonly dark: string; readonly edge: string }>> = {
  face: { dark: 'vec3(0.93, 0.70, 0.64)', edge: '0.06' },
  skin: { dark: 'vec3(0.90, 0.66, 0.60)', edge: '0.05' },
  hair: { dark: 'vec3(0.60, 0.52, 0.66)', edge: '0.03' },
  cloth: { dark: 'vec3(0.66, 0.62, 0.78)', edge: '0.018' },
};

/** 不是慢慢變暗，是一塊亮一塊暗，像畫出來的 */
const STEP = `
	float turned = dot(geometryNormal, directLight.direction) * 0.5 + 0.5 + (vOpen - 0.5) * 0.7;
	float lit = smoothstep(0.5 - EDGE, 0.5 + EDGE, turned);
	float amount = dot(directLight.color, vec3(0.333));
	shine += vec2(amount * lit, amount);
	reflectedLight.directDiffuse += directLight.color * mix(0.35, 0.8, lit) * BRDF_Lambert(material.diffuseColor);`;

const LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace(
    /void RE_Direct_Physical\(([^)]*)\) \{[\s\S]*?\n\}/u,
    `void RE_Direct_Physical($1) {${STEP}\n}`,
  )
  .replace(
    /void RE_IndirectSpecular_Physical\(([^{]*)\{[\s\S]*?\n\}/u,
    'void RE_IndirectSpecular_Physical($1{}',
  );

/** 燈再亮，顏色也不要白掉：太亮的壓下來，暗的不動 */
const CALM = `
{
	vec3 paint = max(diffuseColor.rgb, vec3(0.02));
	vec3 light = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * 0.55) / paint;
	// 路燈再黃，白鞋子也還是白的
	light = mix(light, vec3(dot(light, vec3(0.3, 0.59, 0.11))), 0.42);
	float peak = max(light.r, max(light.g, light.b));
	float calm = 0.25 + 0.40 * (1.0 - exp(-max(0.0, peak - 0.25) / 0.6));
	light *= peak > 0.25 ? calm / peak : 1.0;
	float share = smoothstep(0.38, 0.55, shine.x / max(shine.y, 0.001));
	light *= mix(DARK, vec3(1.08), share);
	reflectedLight.directDiffuse = light * paint;
	reflectedLight.indirectDiffuse = vec3(0.0);
}`;

/** 頭髮：繞著頭一圈的亮帶，還有往馬尾梳的髮線 */
const STRANDS = `
{
	vec3 place = normalize(vSpot);
	float turn = atan(place.x, place.z);
	float ragged = abs(fract(turn * 5.5) - 0.5) * 2.0 + 0.6 * abs(fract(turn * 13.0 + 0.3) - 0.5);
	float width = 0.045 + 0.02 * sin(turn * 9.0) + 0.03 * ragged;
	float ring = smoothstep(0.02, 0.0, abs(place.y - 0.66 + 0.035 * ragged) - width) * step(vUv.x, 55.0);
	diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.3 + 0.03, ring);
	float parting = abs(fract(vUv.x * 1.5 + 0.5) - 0.5) - 0.012 * (1.0 + 3.0 * smoothstep(0.2, 0.8, vUv.y));
	float groove = step(vUv.x, 12.0) * step(parting, 0.05) * smoothstep(0.05, 0.3, vUv.y);
	diffuseColor.rgb *= 1.0 - 0.35 * groove;
}`;

const PAINT: Readonly<Record<Kind, string>> = {
  face: 'diffuseColor.rgb = face(diffuseColor.rgb, vUv);',
  hair: STRANDS,
  skin: '',
  cloth: '',
};

/** 會變的東西：表情、眼睛看哪裡、檔案裡的座標怎麼換成頭上的座標 */
export interface Dials {
  readonly mood: THREE.IUniform<number[]>;
  readonly gaze: THREE.IUniform<THREE.Vector2>;
  readonly skull: THREE.IUniform<THREE.Matrix4>;
}

export function dials(): Dials {
  return {
    mood: { value: MOODS.map(() => 0) },
    gaze: { value: new THREE.Vector2() },
    skull: { value: new THREE.Matrix4() },
  };
}

/** 動漫的上色：顏色在模型裡，光只分亮跟暗 */
export function toon(
  kind: Kind,
  light: THREE.Texture,
  { mood, gaze, skull }: Dials = dials(),
): THREE.MeshStandardMaterial {
  const made = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: light, roughness: 1 });
  const { dark, edge } = SHADE[kind];
  made.defines = { ...made.defines, USE_UV: '', DARK: dark, EDGE: edge };
  made.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, { mood, gaze, skull });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 skull;\nvarying float vOpen;\nvarying vec3 vSpot;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvOpen = color.a;\nvSpot = (skull * vec4(position, 1.0)).xyz - vec3(0.0, 1.05, 0.11);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vOpen;\nvarying vec3 vSpot;\nvec2 shine = vec2(0.0);\n${kind === 'face' ? FEATURES : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `diffuseColor = vec4(diffuseColor.rgb * vColor.rgb, 1.0);\n${PAINT[kind]}`,
      )
      .replace('#include <lights_physical_pars_fragment>', LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${CALM}`);
  };
  made.customProgramCacheKey = (): string => `toon-${kind}`;
  dimmable(made);
  return made;
}
