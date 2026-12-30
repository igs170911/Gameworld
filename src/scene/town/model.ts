import * as THREE from 'three';
import { openModel } from '../people/open';

/** 一整塊模型和它的貼圖 */
export interface Model {
  readonly geometry: THREE.BufferGeometry;
  readonly picture: THREE.Texture;
}

const isMesh = (node: THREE.Object3D): node is THREE.Mesh => node instanceof THREE.Mesh;

/** 檔案裡的座標是壓縮過的整數，先還原成原本的大小 */
function unpack({ geometry, matrixWorld }: THREE.Mesh): THREE.BufferGeometry {
  for (const name of ['position', 'normal']) {
    const packed = geometry.getAttribute(name);
    const plain = new THREE.Float32BufferAttribute(packed.count * 3, 3);
    for (let i = 0; i < packed.count; i++)
      plain.setXYZ(i, packed.getX(i), packed.getY(i), packed.getZ(i));
    geometry.setAttribute(name, plain);
  }
  return geometry.applyMatrix4(matrixWorld);
}

/** 下載一個只有一塊的模型 */
export async function fetchModel(file: string, skin: string): Promise<Model> {
  const [{ scene }, picture] = await Promise.all([
    openModel(file),
    new THREE.TextureLoader().loadAsync(skin),
  ]);
  picture.flipY = false;
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 4;
  // 有些模型的貼圖座標超出 0 到 1，要接著重複
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  const meshes: THREE.Mesh[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (isMesh(node)) meshes.push(node);
  });
  const [mesh] = meshes;
  if (!mesh) throw new Error('模型是空的');
  return { geometry: unpack(mesh), picture };
}
