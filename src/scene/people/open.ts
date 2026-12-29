import type * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export const isSkinned = (node: THREE.Object3D): node is THREE.SkinnedMesh =>
  'isSkinnedMesh' in node;

/** 檔案跟程式包在一起（data: 網址），不必再連線 */
export function unpack(url: string): ArrayBuffer {
  const text = atob(url.slice(url.indexOf(',') + 1));
  return Uint8Array.from(text, (char) => char.charCodeAt(0)).buffer;
}

export async function openModel(url: string): ReturnType<GLTFLoader['parseAsync']> {
  return loader.parseAsync(unpack(url), '');
}
