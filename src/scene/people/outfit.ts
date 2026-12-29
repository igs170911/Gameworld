import * as THREE from 'three';
import type { ClothId, Look, Slot } from './clothes';
import { CLOTHES } from './clothes';
import { draw } from './drawn/drawn';
import type { Wig } from './hair';
import { isSkinned, openModel } from './open';
import { clothSkin } from './skin';

const MODELS = import.meta.glob<string>('./assets/wear/*.glb', {
  import: 'default',
  query: '?inline',
});
const SKINS = import.meta.glob<string>('./assets/wear/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
const FOLDER = './assets/wear/';

async function cut(id: ClothId): Promise<THREE.SkinnedMesh> {
  const file = await MODELS[`${FOLDER}${id}.glb`]?.();
  if (file === undefined) throw new Error(`衣櫃裡沒有 ${id}`);
  const { scene } = await openModel(file);
  const found: THREE.SkinnedMesh[] = [];
  scene.traverse((node) => {
    if (isSkinned(node)) found.push(node);
  });
  const [mesh] = found;
  if (!mesh) throw new Error(`${id} 的模型壞了`);
  return mesh;
}

/** 一個人身上的衣服。每一件都掛在同一副骨架上，所以怎麼動都跟著身體 */
export class Outfit {
  private readonly worn = new Map<Slot, THREE.SkinnedMesh>();
  /** 正要換上的，後按的才算 */
  private readonly wanted = new Map<Slot, ClothId | null>();

  constructor(
    private readonly body: THREE.Object3D,
    private light: THREE.Texture,
    private readonly wig: Wig | null,
  ) {}

  /** 從頭到腳穿好 */
  async dress(look: Look): Promise<void> {
    await Promise.all([
      this.wear('top', look.top),
      this.wear('bottom', look.bottom),
      this.wear('shoes', look.shoes),
      this.wear('hat', look.hat),
    ]);
  }

  /** 換一件；新的下載好才脫掉舊的，不會有一瞬間沒穿 */
  async wear(slot: Slot, id: ClothId | null): Promise<void> {
    this.wanted.set(slot, id);
    const mesh = id === null ? null : await this.sew(id);
    if (this.wanted.get(slot) !== id) return;
    if (slot === 'hat') this.wig?.tuck(id);
    const old = this.worn.get(slot);
    if (mesh) {
      this.worn.set(slot, mesh);
      this.body.add(mesh);
    } else this.worn.delete(slot);
    if (!old) return;
    old.removeFromParent();
    discard(old);
  }

  lightBy(light: THREE.Texture): void {
    this.light = light;
    for (const { material } of this.worn.values())
      if (material instanceof THREE.MeshStandardMaterial) material.envMap = light;
  }

  /** 把衣服的骨頭換成這個人的骨頭 */
  private async sew(id: ClothId): Promise<THREE.SkinnedMesh> {
    const urls = [SKINS[`${FOLDER}${id}.webp`], SKINS[`${FOLDER}${id}_n.webp`]] as const;
    // 沒有貼圖的就是動漫風的，顏色在模型裡
    const [mesh, material] = await Promise.all([
      cut(id),
      urls[0] === undefined ? null : clothSkin(urls, CLOTHES[id].fabric, this.light),
    ]);
    const { bones, boneInverses } = mesh.skeleton;
    const mine = bones.map(({ name }) => this.body.getObjectByName(name) as THREE.Bone);
    mesh.bind(new THREE.Skeleton(mine, boneInverses), mesh.bindMatrix);
    if (!material) {
      draw(mesh, this.light);
      return mesh;
    }
    mesh.material = material;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** 換下來的衣服把記憶體還回去；再穿時從瀏覽器的快取拿，很快 */
function discard({ geometry, material, skeleton }: THREE.SkinnedMesh): void {
  geometry.dispose();
  skeleton.dispose();
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  material.map?.dispose();
  material.normalMap?.dispose();
  material.dispose();
}
