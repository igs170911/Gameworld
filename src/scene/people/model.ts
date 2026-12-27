import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Skins } from './skin';
import { dress } from './skin';

/** 一個人要用到的檔案 */
export interface Files {
  readonly model: string;
  readonly skins: Skins;
  /** 用男生還是女生錄的站姿、坐姿 */
  readonly manner: 'm' | 'f';
  /** 多高，1 是模型原本的大小 */
  readonly scale: number;
}
type Clips = ReadonlyMap<string, THREE.AnimationClip>;

/** 一副身體和它會做的動作 */
export interface FigureModel {
  readonly body: THREE.Object3D;
  readonly meshes: readonly THREE.SkinnedMesh[];
  readonly clips: Clips;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const HIPS = 'hips.position';

/** 模型跟程式包在一起（data: 網址），不必再連線 */
async function open(url: string): ReturnType<GLTFLoader['parseAsync']> {
  const text = atob(url.slice(url.indexOf(',') + 1));
  return loader.parseAsync(Uint8Array.from(text, (char) => char.charCodeAt(0)).buffer, '');
}

/** 大家共用的動作，只下載一次 */
let shared: Promise<Clips> | null = null;
function fetchClips(): Promise<Clips> {
  shared ??= import('./moves').then(async ({ MOVES }) => {
    const { animations } = await open(MOVES);
    return new Map(animations.map((clip) => [clip.name, clip]));
  });
  return shared;
}

/** 同一套動作套到這副身體：關節轉的角度一樣，腰的高度照腿長；女生有自己的版本就用自己的 */
function fit(clips: Clips, ratio: number, manner: Files['manner']): Clips {
  const names = [...clips.keys()].filter((name) => !name.endsWith('F'));
  const own = names.map((name) => {
    const clip = (manner === 'f' ? clips.get(`${name}F`) : undefined) ?? clips.get(name);
    const tracks = (clip?.tracks ?? []).map((track) => {
      if (track.name !== HIPS || ratio === 1) return track;
      const values = track.values.map((n) => n * ratio);
      return new THREE.VectorKeyframeTrack(HIPS, track.times, values);
    });
    return [name, new THREE.AnimationClip(name, clip?.duration, tracks)] as const;
  });
  return new Map(own);
}

const isSkinned = (node: THREE.Object3D): node is THREE.SkinnedMesh => 'isSkinnedMesh' in node;

/** 錄動作的人，腰離地多高 */
const RECORDED_HIPS = 8.95;

export async function loadFigure(files: Files, light: THREE.Texture): Promise<FigureModel> {
  const [{ scene }, clips] = await Promise.all([open(files.model), fetchClips()]);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.traverse((node) => {
    if (isSkinned(node)) meshes.push(node);
  });
  await dress(meshes, files.skins, light);
  scene.scale.setScalar(files.scale);
  const hips = scene.getObjectByName('hips')?.position.y ?? RECORDED_HIPS;
  return { body: scene, meshes, clips: fit(clips, hips / RECORDED_HIPS, files.manner) };
}
