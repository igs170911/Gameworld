import type * as THREE from 'three';

/** 衣服的料子：織法、1536 點的貼圖裡有幾條紗、紗有多立體、邊緣的絨毛感 */
export interface Fabric {
  readonly knit: boolean;
  readonly yarns: number;
  readonly depth: number;
  readonly fuzz: number;
}

export const KNITWEAR: Fabric = { knit: true, yarns: 230, depth: 0.4, fuzz: 0.8 };
export const TRACKSUIT: Fabric = { knit: false, yarns: 800, depth: 0.25, fuzz: 0.5 };
/** 牛仔布：紗粗、挺，沒什麼毛 */
export const DENIM: Fabric = { knit: false, yarns: 620, depth: 0.32, fuzz: 0.25 };
export const COTTON: Fabric = { knit: false, yarns: 900, depth: 0.2, fuzz: 0.5 };

/** 布紋用算的，不佔檔案，靠再近也清楚；遠到看不出來就淡掉，才不會閃 */
const WEAVE = `
float woven;
vec3 weave(vec2 at) {
	// 每件衣服的圖大小不一樣，紗的粗細要一樣
	vec2 p = at * YARNS * vec2(textureSize(map, 0)) / 1536.0;
	vec2 blur = fwidth(p);
	float near = 1.0 - smoothstep(0.25, 0.7, max(blur.x, blur.y));
#ifdef KNIT
	float across = fract(p.x) - 0.5;
	float along = fract(p.y + abs(across) * 1.1) - 0.5;
	vec2 slope = -vec2(sin(across * 12.566) * 1.2, sin(along * 6.283));
	float rise = 0.5 + 0.5 * cos(along * 6.283) * (1.0 - pow(abs(across) * 2.0, 4.0));
	rise -= smoothstep(0.12, 0.0, abs(across)) * 0.3;
#else
	float over = step(1.0, mod(p.x + floor(p.y), 2.0));
	vec2 cell = fract(p) - 0.5;
	vec2 slope = -sin(cell * 6.283) * mix(vec2(0.5, 1.0), vec2(1.0, 0.5), over);
	float rise = cos(cell.x * 3.1416) * cos(cell.y * 3.1416);
#endif
	return vec3(slope * YARN_DEPTH, rise - 0.6) * near;
}`;

/** 凹凸圖的藍色記著哪裡是布，手和脖子不要有布紋 */
const YARN = `
woven = texture2D(normalMap, vNormalMapUv).b;
vec3 yarn = weave(vMapUv) * woven;
diffuseColor.rgb *= 1.0 + yarn.z * YARN_DEPTH * 0.55;`;

const BUMPS = `
vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
mapN.xy = (mapN.xy + yarn.xy) * normalScale;
mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));
normal = normalize(tbn * mapN);`;

/** 布的邊緣有細毛，逆著看會亮一點 */
const FUZZ = `
float edge = pow(1.0 - saturate(dot(normal, geometryViewDir)), 2.5);
vec3 around = reflectedLight.indirectDiffuse / (diffuseColor.rgb + 0.02);
reflectedLight.directDiffuse += (diffuseColor.rgb + 0.03) * around * woven * FUZZ * edge;`;

/** 讓身體的材質有布紋；皮膚的效果（先裝好的）留著 */
export function tailor(material: THREE.MeshStandardMaterial, fabric: Fabric): void {
  material.defines = {
    ...material.defines,
    YARNS: fabric.yarns.toFixed(1),
    YARN_DEPTH: fabric.depth.toFixed(2),
    FUZZ: fabric.fuzz.toFixed(2),
    ...(fabric.knit ? { KNIT: '' } : {}),
  };
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer): void => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${WEAVE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${YARN}`)
      .replace('#include <normal_fragment_maps>', BUMPS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FUZZ}`);
  };
}
