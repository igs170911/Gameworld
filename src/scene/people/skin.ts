import * as THREE from 'three';
import iris from './assets/eye.webp';
import { blush, sink } from './complexion';
import type { Fabric } from './fabric';
import { tailor } from './fabric';
import { dimmable, soften } from './flesh';

/** 模型的部分：頭、有鏤空的（頭髮和睫毛）、眼珠；衣服和手另外穿上去 */
const PARTS = ['head', 'opacity', 'eye'] as const;
type Part = (typeof PARTS)[number];

/** 貼圖：顏色和凹凸；頭髮只有顏色 */
export interface Skins {
  readonly head: readonly [string, string];
  readonly opacity: readonly [string];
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
const BOUNCE = { head: 0.75, opacity: 0, eye: 0 };
/** 人像拍得比較白，壓下來才像在燈泡底下 */
const WARM = '#d8ccbd';
const LOOKS: Record<Part, THREE.MeshStandardMaterialParameters> = {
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
  if (part === 'head') made.defines = { ...made.defines, HAIRY: '' };
  if (BOUNCE[part] > 0) soften(made, BOUNCE[part]);
  if (part === 'head') blush(made);
  if (part === 'eye') sink(made);
  dimmable(made);
  return made;
}

/** 一件衣服的料子；手也畫在上衣的圖裡，所以跟皮膚一樣處理 */
export async function clothSkin(
  [color, bumps]: readonly [string | undefined, string | undefined],
  fabric: Fabric,
  light: THREE.Texture,
): Promise<THREE.MeshStandardMaterial> {
  const [map, normalMap] = await Promise.all([picture(color, true), picture(bumps, false)]);
  const look = { roughness: 0.86, color: WARM, envMap: light, envMapIntensity: FILL };
  // 兩面都畫：從領口、褲管看進去是布，不是一個洞
  const side = THREE.DoubleSide;
  const made = new THREE.MeshStandardMaterial({ ...look, map, normalMap, side });
  soften(made, BOUNCE.head);
  tailor(made, fabric);
  dimmable(made);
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
      return [part, material(part, look)] as const;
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
