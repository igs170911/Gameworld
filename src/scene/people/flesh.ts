import * as THREE from 'three';

/** 皮膚用的法線：柔的給漫射光，細的給反光；頭髮不反光 */
const SOFT = 'vec3 soft;\nfloat fur;\n';
const FUR = `
fur = 1.0 - smoothstep(0.03, 0.12, dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)));
roughnessFactor = mix(roughnessFactor, 0.78, fur);`;

/** 光在皮膚底下會散開，紅光走得最遠，所以明暗交界帶一點紅 */
const SCATTER = `
	float flesh = smoothstep(0.16, 0.32, dot(material.diffuseColor, vec3(0.4, 0.5, 0.1)));
	vec3 spread = vec3(0.24, 0.13, 0.09);
	vec3 bent = saturate((dot(soft, directLight.direction) + spread) / (1.0 + spread));
	vec3 scattered = mix(vec3(dotNL), bent * (bent * 0.25 + 0.75), flesh) * directLight.color;`;

/** 吊燈在頭頂，眼窩會太暗：桌面和牆反射回來的光補一點 */
const BOUNCE = `
	float seen = saturate(dot(soft, geometryViewDir)) * 0.75 + 0.25;
	#ifdef HAIRY
	radiance *= 1.0 - 0.6 * fur;
#endif
	irradiance += vec3(1.0, 0.92, 0.82) * BOUNCE_LIGHT * seen * smoothstep(0.0, 0.9, dot(irradiance, vec3(0.333)));`;

const LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace(/(vec3 irradiance = dotNL \* directLight\.color;)/, `$1${SCATTER}`)
  .replace('directDiffuse += irradiance *', 'directDiffuse += scattered *');

/** 周圍的光剩多少：下雨的傍晚天色很暗 */
const around = { value: 1 };

export function dim(share: number): void {
  around.value = share;
}

/** 讓材質跟著天色變暗 */
export function dimmable(material: THREE.MeshStandardMaterial): void {
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer): void => {
    before(shader, renderer);
    shader.uniforms['around'] = around;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float around;')
      .replace(
        '#include <lights_fragment_maps>',
        '#include <lights_fragment_maps>\nirradiance *= around;\nradiance *= around;',
      );
  };
}

/** 讓標準材質看起來像皮膚；bounce 是補光多強 */
export function soften(material: THREE.MeshStandardMaterial, bounce: number): void {
  material.defines = { ...material.defines, BOUNCE_LIGHT: bounce.toFixed(2) };
  material.onBeforeCompile = (shader): void => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SOFT}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FUR}`)
      .replace(
        '#include <normal_fragment_maps>',
        'soft = normal;\n#include <normal_fragment_maps>\nsoft = normalize(mix(soft, normal, 0.35));',
      )
      .replace('#include <lights_physical_pars_fragment>', LIGHTS)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${BOUNCE}`);
  };
}
