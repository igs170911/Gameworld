import * as THREE from 'three';
import type { Box } from '../packed';
import { indices, open, positions, undiff, weave } from '../packed';

/** 模型檔裡每個動作的資料放在哪；格式由 render/pack_player.py 產生 */
interface ClipEntry {
  readonly frames: number;
  readonly loop: boolean;
  /** 腰部最多移動多少 */
  readonly reach: number;
  readonly q: number;
  readonly h: number;
}
interface Head {
  readonly fps: number;
  readonly joints: readonly { readonly name: string; readonly parent: number; at: number[] }[];
  readonly mesh: Box & Record<'index' | 'p' | 'n' | 'u' | 'j' | 'w' | 'i', number>;
  readonly clips: Readonly<Record<string, ClipEntry>>;
}
export interface FigureModel {
  readonly body: THREE.SkinnedMesh;
  readonly clips: ReadonlyMap<string, THREE.AnimationClip>;
}

/** 動作資料存成 -2047 到 2047 */
const STEPS = 2047;

const signed = (n: number): number => (n > 32767 ? n - 65536 : n) / STEPS;

/** 存檔是一欄一欄放，這裡排回一格一格 */
function frames(planes: Uint16Array, count: number, scale = 1): Float32Array {
  const width = planes.length / count;
  return Float32Array.from({ length: planes.length }, (_, i) => {
    return signed(planes[(i % width) * count + Math.floor(i / width)] ?? 0) * scale;
  });
}

function toClip(
  name: string,
  entry: ClipEntry,
  head: Head,
  body: ArrayBuffer,
): THREE.AnimationClip {
  const { frames: count, reach, q, h } = entry;
  const times = Array.from({ length: count }, (_, i) => i / head.fps);
  const turns = frames(undiff(body, q, count * head.joints.length * 4, count), count);
  const width = head.joints.length * 4;
  const tracks: THREE.KeyframeTrack[] = head.joints.map((joint, j) => {
    const own = times.flatMap((_, f) => [...turns.slice(f * width + j * 4, f * width + j * 4 + 4)]);
    return new THREE.QuaternionKeyframeTrack(`${joint.name}.quaternion`, times, own);
  });
  const [x = 0, y = 0, z = 0] = head.joints[0]?.at ?? [];
  const hips = frames(undiff(body, h, count * 3, count), count, reach);
  const places = hips.map((n, i) => n + ([x, y, z][i % 3] ?? 0));
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, [...places]));
  return new THREE.AnimationClip(name, count / head.fps, tracks);
}

function toBones(head: Head): THREE.Bone[] {
  const bones = head.joints.map(({ name }) => Object.assign(new THREE.Bone(), { name }));
  head.joints.forEach(({ parent, at }, i) => {
    const base = head.joints[parent]?.at ?? [0, 0, 0];
    const bone = bones[i];
    bone?.position.set(...([0, 1, 2].map((k) => (at[k] ?? 0) - (base[k] ?? 0)) as Triple));
    if (bone) bones[parent]?.add(bone);
  });
  return bones;
}
type Triple = [number, number, number];

function toGeometry({ mesh }: Head, body: ArrayBuffer): THREE.BufferGeometry {
  const { count, index } = mesh;
  const geometry = new THREE.BufferGeometry();
  const add = (name: string, data: THREE.TypedArray, size: number, unit: boolean): void => {
    geometry.setAttribute(name, new THREE.BufferAttribute(data, size, unit));
  };
  const bytes = (at: number): Uint8Array =>
    weave(new Uint8Array(body, at, count * 4), new Uint8Array(count * 4), count, 4);
  const normal = new Int8Array(body, mesh.n, count * 3);
  const uv = undiff(body, mesh.u, count * 2, count);
  add('position', positions(mesh, undiff(body, mesh.p, count * 3, count)), 3, false);
  add('normal', weave(normal, new Int8Array(count * 4), count, 4), 4, true);
  add('uv', weave(uv, new Uint16Array(count * 2), count, 2), 2, true);
  add('skinIndex', bytes(mesh.j), 4, false);
  add('skinWeight', bytes(mesh.w), 4, true);
  const order = indices(new Uint8Array(body, mesh.i, index * 3), index);
  geometry.setIndex(new THREE.BufferAttribute(order, 1));
  return geometry;
}

/** 模型檔和貼圖的網址 */
export interface FigureFiles {
  readonly model: string;
  readonly skin: string;
}
type Clips = ReadonlyMap<string, THREE.AnimationClip>;

/** 別人的動作套到這副身體：關節轉的角度一樣，腰的高度照腿長縮放 */
function borrow(clips: Clips, { joints }: Head): Clips {
  const own = joints[0]?.at[1] ?? 0;
  const fitted = [...clips].map(([name, clip]) => {
    const copy = clip.clone();
    const hips = copy.tracks.find((track) => track.name === 'hips.position');
    const lender = clips.get('idle')?.tracks.find((track) => track.name === 'hips.position');
    const ratio = own / (lender?.values[1] ?? own);
    if (hips) hips.values = hips.values.map((n) => n * ratio);
    return [name, copy] as const;
  });
  return new Map(fitted);
}

/** 一個人：模型、骨架和真人錄下來的動作。站起來才需要；moves 是跟別人借動作 */
export async function loadFigure(files: FigureFiles, moves?: Clips): Promise<FigureModel> {
  const [file, map] = await Promise.all([
    open(files.model),
    new THREE.TextureLoader().loadAsync(files.skin),
  ]);
  // 檔案跟程式一起打包，格式一定對得上
  const head = file.head as Head;
  const data = file.body;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bones = toBones(head);
  const material = new THREE.MeshLambertMaterial({
    map,
    side: THREE.DoubleSide,
    // 髮尾和鏡片是鏤空的
    alphaTest: 0.5,
    // 房間的反射光：背光的那面才不會一片黑
    emissive: '#a08468',
    emissiveMap: map,
  });
  const body = new THREE.SkinnedMesh(toGeometry(head, data), material);
  const [root] = bones;
  if (root) body.add(root);
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(bones));
  body.frustumCulled = false;
  const clips = Object.entries(head.clips).map(([name, entry]) => {
    return [name, toClip(name, entry, head, data)] as const;
  });
  return { body, clips: moves ? borrow(moves, head) : new Map(clips) };
}
