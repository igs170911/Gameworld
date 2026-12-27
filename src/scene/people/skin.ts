import * as THREE from 'three';

/** 模型的三個部分：身體、頭、有鏤空的（頭髮和睫毛） */
const PARTS = ['body', 'head', 'opacity'] as const;
type Part = (typeof PARTS)[number];

/** 貼圖：顏色和凹凸；頭髮只有顏色 */
export interface Skins {
  readonly body: readonly [string, string];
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
const LOOKS: Record<Part, THREE.MeshStandardMaterialParameters> = {
  body: { roughness: 0.88 },
  head: { roughness: 0.62 },
  // 髮絲邊緣交給抗鋸齒去融合，不必排順序
  opacity: { roughness: 0.6, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide },
};

/** 穿上貼圖，才照得到客廳的燈 */
export async function dress(
  meshes: readonly THREE.SkinnedMesh[],
  skins: Skins,
  light: THREE.Texture,
): Promise<void> {
  const materials = await Promise.all(
    PARTS.map(async (part) => {
      const [color, bumps] = skins[part];
      const [map, normalMap] = await Promise.all([picture(color, true), picture(bumps, false)]);
      const look = { ...LOOKS[part], map, normalMap, envMap: light, envMapIntensity: FILL };
      return [part, new THREE.MeshStandardMaterial(look)] as const;
    }),
  );
  const wardrobe = new Map<string, THREE.Material>(materials);
  for (const mesh of meshes) {
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    mesh.material = wardrobe.get(material?.name ?? '') ?? mesh.material;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  }
}
