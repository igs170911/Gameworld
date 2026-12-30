import * as THREE from 'three';
import type { Look } from './clothes';
import type { Hair } from './hair';
import { Wig } from './hair';
import { isSkinned, openModel } from './open';
import { Outfit } from './outfit';
import type { Skins } from './skin';
import { dress } from './skin';

/** 一個人要用到的檔案 */
export interface Files {
  readonly model: string;
  readonly skins: Skins;
  readonly hair: Hair;
  /** 一開始穿什麼 */
  readonly look: Look;
  /** 用男生還是女生錄的站姿、坐姿 */
  readonly manner: 'm' | 'f';
  /** 多高，1 是模型原本的大小 */
  readonly scale: number;
}
type Clips = ReadonlyMap<string, THREE.AnimationClip>;

/** 一副身體和它會做的動作 */
export interface FigureModel {
  readonly body: THREE.Object3D;
  readonly meshes: readonly THREE.Mesh[];
  readonly outfit: Outfit;
  readonly clips: Clips;
}

const HIPS = 'hips.position';

/** 大家共用的動作，只下載一次 */
let shared: Promise<Clips> | null = null;
function fetchClips(): Promise<Clips> {
  shared ??= import('./moves').then(async ({ MOVES }) => {
    const { animations } = await openModel(MOVES);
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
  const made = new Map(own);
  for (const [name, like] of Object.entries(SAME)) {
    const clip = made.get(like);
    if (clip) made.set(name, clip);
  }
  return made;
}

/** 喝汽水、吃香腸跟喝茶是同一個動作，只是手上多一樣東西 */
const SAME = { soda: 'drink', snack: 'drink' } as const;

/** 錄動作的人，腰離地多高 */
const RECORDED_HIPS = 8.95;

export async function loadFigure(files: Files, light: THREE.Texture): Promise<FigureModel> {
  const [{ scene }, clips] = await Promise.all([openModel(files.model), fetchClips()]);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.traverse((node) => {
    if (isSkinned(node)) meshes.push(node);
  });
  const wig = new Wig(files.hair, light);
  const outfit = new Outfit(scene, light, wig);
  await Promise.all([dress(meshes, files.skins, light), outfit.dress(files.look)]);
  scene.getObjectByName('head')?.add(wig.root);
  scene.scale.setScalar(files.scale);
  const hips = scene.getObjectByName('hips')?.position.y ?? RECORDED_HIPS;
  const looks = [...meshes, wig.mesh];
  return {
    body: scene,
    meshes: looks,
    outfit,
    clips: fit(clips, hips / RECORDED_HIPS, files.manner),
  };
}
