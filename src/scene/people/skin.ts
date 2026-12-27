import * as THREE from 'three';
import iris from './assets/eye.webp';
import type { Fabric } from './fabric';
import { tailor } from './fabric';
import { soften } from './flesh';

/** 模型的四個部分：身體、頭、有鏤空的（頭髮和睫毛）、眼珠 */
const PARTS = ['body', 'head', 'opacity', 'eye'] as const;
type Part = (typeof PARTS)[number];

/** 貼圖：顏色和凹凸；頭髮只有顏色 */
export interface Skins {
  readonly body: readonly [string, string];
  readonly head: readonly [string, string];
  readonly opacity: readonly [string];
  readonly fabric: Fabric;
}

const loader = new THREE.TextureLoader();

async function picture(url: string | undefined, colored: boolean): Promise<THREE.Texture | null> {
  if (url === undefined) return null;
  const texture = await loader.loadAsync(url);
  // glTF 的貼圖座標原點在左上角
  texture.flipY = false;
  texture.anisotropy = 4;
  if (colored) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 牆壁和桌巾反射回來的光，臉的陰影面才看得清楚 */
const FILL = 1.35;
/** 臉和手的補光，兩邊一樣膚色才接得起來 */
const BOUNCE = { body: 0.22, head: 0.22, opacity: 0, eye: 0 };
/** 人像拍得比較白，壓下來才像在燈泡底下 */
const WARM = '#d8ccbd';
const LOOKS: Record<Part, THREE.MeshStandardMaterialParameters> = {
  body: { roughness: 0.86, color: WARM },
  head: { roughness: 0.56, color: WARM },
  // 髮絲邊緣交給抗鋸齒去融合，不必排順序
  opacity: { roughness: 0.72, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide },
  // 濕濕的，才有眼神光
  eye: { roughness: 0.08, color: '#c4b9ae' },
};

function material(
  part: Part,
  look: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  const made = new THREE.MeshStandardMaterial({ ...LOOKS[part], ...look });
  if (BOUNCE[part] > 0) soften(made, BOUNCE[part]);
  return made;
}

/** 穿上貼圖，才照得到客廳的燈 */
export async function dress(
  meshes: readonly THREE.SkinnedMesh[],
  skins: Skins,
  light: THREE.Texture,
): Promise<void> {
  const materials = await Promise.all(
    PARTS.map(async (part) => {
      const [color, bumps] = part === 'eye' ? [iris] : skins[part];
      const [map, normalMap] = await Promise.all([picture(color, true), picture(bumps, false)]);
      const look = { map, normalMap, envMap: light, envMapIntensity: FILL };
      const made = material(part, look);
      if (part === 'body') tailor(made, skins.fabric);
      return [part, made] as const;
    }),
  );
  const wardrobe = new Map<string, THREE.Material>(materials);
  for (const mesh of meshes) {
    const worn = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    mesh.material = wardrobe.get(worn?.name ?? '') ?? mesh.material;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  }
}
