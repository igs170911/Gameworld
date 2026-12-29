import type * as THREE from 'three';
import { MOODS } from './features';
import { outline } from './ink';
import type { Kind } from './toon';
import { dials, toon } from './toon';

/** 眼珠轉一點點，畫出來的眼睛要移多少 */
const ROVE = 1.1;

const kindOf = (name: string | undefined): Kind =>
  name === 'face' || name === 'hair' || name === 'skin' ? name : 'cloth';

/** 上色、描邊；衣服和身體都用這個 */
export function draw(mesh: THREE.SkinnedMesh, light: THREE.Texture): void {
  const worn = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const kind = kindOf(worn?.name);
  const set = dials();
  const { bones, boneInverses } = mesh.skeleton;
  const skull = boneInverses[bones.findIndex(({ name }) => name === 'head')];
  if (skull) set.skull.value.copy(skull);
  mesh.material = toon(kind, light, set);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  outline(mesh, kind);
  if (kind !== 'face') return;
  // 表情照樣從這裡調，只是不推動模型，是交給畫臉的程式
  mesh.morphTargetDictionary = Object.fromEntries(MOODS.map((mood, i) => [mood, i]));
  mesh.morphTargetInfluences = set.mood.value;
  const eye = bones.find(({ name }) => name === 'eyeL');
  mesh.onBeforeRender = (): void => {
    if (eye) set.gaze.value.set(eye.quaternion.y * 2 * ROVE, eye.quaternion.x * -2 * ROVE);
  };
}
